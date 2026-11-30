/* ============================================================
   CARTRACK — DOCUMENTOS / INTERPRETAÇÃO DO DUA

   Extrai do texto (OCR ou PDF) de um Documento Único Automóvel:
     A   = Matrícula (só formatos portugueses; corrige O/0, I/1…)
     B   = Data da primeira matrícula (só o ano)
     D.1 = Marca (só marcas conhecidas)
     D.3 = Designação comercial / modelo (valor curto e limpo)
     R   = Cor (só cores conhecidas)

   Função pura (sem DOM). Campos não reconhecidos ficam "".

   Global exposto: CTDuaParser
   ============================================================ */

(function (root) {
    "use strict";

    // Posições possíveis de letras (L) e algarismos (D) nos três grupos.
    const PLATE_FORMATS = [
        ["D", "L", "D"],
        ["L", "D", "L"],
        ["D", "D", "L"],
        ["L", "L", "D"],
        ["D", "L", "L"],
        ["L", "D", "D"]
    ];

    const MAKE_RULES = [
        [/\bRENAULT\s+TRUCKS?\b/i, "RENAULT TRUCKS"],
        [/\bRENAULT\b/i, "RENAULT"],
        [/\bSCANIA\b/i, "SCANIA"],
        [/\bMERCEDES(?:[- ]BENZ)?\b/i, "MERCEDES-BENZ"],
        [/\bVOLVO\b/i, "VOLVO"], [/\bDAF\b/i, "DAF"],
        [/\bIVECO\b/i, "IVECO"], [/\bMAN\b/i, "MAN"],
        [/\bFORD\b/i, "FORD"], [/\bPEUGEOT\b/i, "PEUGEOT"],
        [/\bCITRO[EË]N\b/i, "CITROËN"], [/\bFIAT\b/i, "FIAT"],
        [/\bTOYOTA\b/i, "TOYOTA"], [/\bOPEL\b/i, "OPEL"],
        [/\bNISSAN\b/i, "NISSAN"], [/\bMITSUBISHI\b/i, "MITSUBISHI"],
        [/\bISUZU\b/i, "ISUZU"], [/\bHONDA\b/i, "HONDA"],
        [/\bKIA\b/i, "KIA"], [/\bHYUNDAI\b/i, "HYUNDAI"],
        [/\bSKODA\b/i, "SKODA"], [/\bSEAT\b/i, "SEAT"],
        [/\bVOLKSWAGEN\b|\bVW\b/i, "VOLKSWAGEN"],
        [/\bBMW\b/i, "BMW"], [/\bAUDI\b/i, "AUDI"],
        [/\bDACIA\b/i, "DACIA"]
    ];

    // Modelos sem algarismos aceites no campo D.3.
    const KNOWN_WORD_MODELS = new Set([
        "CLIO", "MEGANE", "CAPTUR", "KADJAR", "KANGOO", "MASTER", "TRAFIC",
        "SCENIC", "TWINGO", "CORSA", "ASTRA", "COMBO", "VIVARO",
        "DUCATO", "DOBLO", "PANDA", "PUNTO", "TRANSIT", "RANGER", "FIESTA",
        "FOCUS", "CIVIC", "ACCORD", "HILUX", "LANDCRUISER", "YARIS", "COROLLA",
        "SPRINTER", "ATEGO", "ACTROS", "AROCS", "ANTOS", "FH", "FM", "FL",
        "RANGE", "DISCOVERY", "DEFENDER", "TIGUAN", "GOLF", "PASSAT", "CADDY"
    ]);

    // Modelos identificados por um único carácter.
    const KNOWN_SINGLE_MODELS = new Set(["T", "7"]);

    const COLOR_RULES = [
        [/\bBRANCO\b/i, "Branco"], [/\bPRETO\b/i, "Preto"],
        [/\bCINZENTO\b|\bCINZA\b/i, "Cinzento"],
        [/\bPRATA\b/i, "Prata"], [/\bAZUL\b/i, "Azul"],
        [/\bVERMELHO\b/i, "Vermelho"], [/\bVERDE\b/i, "Verde"],
        [/\bAMARELO\b/i, "Amarelo"], [/\bBEGE\b/i, "Bege"],
        [/\bCASTANHO\b|\bCASTANHA\b/i, "Castanho"],
        [/\bLARANJA\b/i, "Laranja"], [/\bDOURADO\b/i, "Dourado"],
        [/\bBORDEAUX\b/i, "Bordeaux"], [/\bROXO\b/i, "Roxo"]
    ];

    const firstRuleMatch = (rules, value) =>
        rules.find(([pattern]) => pattern.test(value))?.[1] || "";

    /* ------------------------------------------------------------
       A — MATRÍCULA
       ------------------------------------------------------------ */

    function extractPlate(source, findLineValue) {
        const plateSource = findLineValue(/^A\s*[.:)\-–]?\s*(.*)$/i) ||
            (source.match(/(?:^|\s)A\s+((?:\d{2}\s*[- ]?\s*[A-Z]{2}\s*[- ]?\s*\d{2}|[A-Z]{2}\s*[- ]?\s*\d{2}\s*[- ]?\s*[A-Z]{2}))(?:\s|$)/im)?.[1] || "");

        const plateRaw = String(plateSource).toUpperCase();

        // 1. Matrícula já reconhecida corretamente.
        const plateMatch = plateRaw.match(
            /\b(?:\d{2}\s*[- ]?\s*[A-Z]{2}\s*[- ]?\s*\d{2}|[A-Z]{2}\s*[- ]?\s*\d{2}\s*[- ]?\s*[A-Z]{2})\b/
        );

        let compactPlate = plateMatch ? plateMatch[0].replace(/[^A-Z0-9]/g, "") : "";

        // 2. O OCR confundiu letras com algarismos: tenta os formatos conhecidos.
        if (!compactPlate) {
            const rawCandidate = plateRaw.match(/\b(?:[A-Z0-9]{2}[\s-]*){3}\b/)?.[0] || "";
            const groups = rawCandidate.replace(/[^A-Z0-9]/g, "").match(/.{2}/g) || [];

            if (groups.length === 3) {
                const normalizeLetters = value => value.replace(/0/g, "O").replace(/1/g, "J");

                const normalizeDigits = value => value
                    .replace(/[OQD]/g, "0")
                    .replace(/[IL|]/g, "1")
                    .replace(/S/g, "5")
                    .replace(/B/g, "8");

                for (const format of PLATE_FORMATS) {
                    const candidate = groups.map((group, index) =>
                        format[index] === "L" ? normalizeLetters(group) : normalizeDigits(group)
                    );

                    const valid = candidate.every((group, index) =>
                        format[index] === "L" ? /^[A-Z]{2}$/.test(group) : /^\d{2}$/.test(group)
                    );

                    if (valid) {
                        compactPlate = candidate.join("");
                        break;
                    }
                }
            }
        }

        return compactPlate ? compactPlate.match(/.{2}/g).join("-") : "";
    }

    /* ------------------------------------------------------------
       B — ANO DA PRIMEIRA MATRÍCULA
       ------------------------------------------------------------ */

    function extractYear(source, findLineValue) {
        const dateValue = findLineValue(/^B\s*[.:)\-–]?\s*(.*)$/i) ||
            (source.match(/(?:^|\s)B\s+(.{1,24}?)(?=\s+(?:C|D\s*[.]?\s*1|I)\b|$)/im)?.[1] || "");

        return String(dateValue).match(/\b(?:19|20)\d{2}\b/)?.[0] || "";
    }

    /* ------------------------------------------------------------
       D.1 — MARCA
       ------------------------------------------------------------ */

    function extractMake(source, findLineValue) {
        const makeValue = findLineValue(/^D\s*[.]?\s*1\s*[:.)\-–]?\s*(.*)$/i) ||
            (source.match(/(?:^|\s)D\s*[.]?\s*1\s+(.{1,45}?)(?=\s+D\s*[.]?\s*[23]\b|\s+E\b|\s+F[.]|$)/im)?.[1] || "");

        return firstRuleMatch(MAKE_RULES, makeValue);
    }

    /* ------------------------------------------------------------
       D.3 — MODELO
       ------------------------------------------------------------ */

    function extractModel(source, findLineValue) {
        let modelo = findLineValue(/^D\s*[.]?\s*3\s*[:.)\-–]?\s*(.*)$/i);

        if (!modelo) {
            modelo = source.match(/(?:^|\s)D\s*[.]?\s*3\s+(.{1,45}?)(?=\s+(?:E\b|F[.]|G\b|H\b|J[.]|K\b|R\b)|$)/im)?.[1] || "";
        }

        modelo = String(modelo)
            .replace(/\s+(?:E\b|F[.]|G\b|H\b|J[.]|K\b|R\b)[\s\S]*$/i, "")
            .replace(/[|¦].*$/, "")
            .replace(/[^A-Z0-9À-Ý .\-/]/gi, " ")
            .replace(/\s+/g, " ")
            .trim()
            .toUpperCase();

        // Confusão comum do OCR em códigos de modelo: R4S0 -> R450.
        if (/^R\dS\d(?:\s|$)/.test(modelo)) {
            modelo = modelo.replace(/^R(\d)S(\d).*$/, "R$15$2");
        }

        // Código de modelo no início: ignora palavras de outros campos.
        if (/^R\d{3}\b/.test(modelo)) {
            modelo = modelo.match(/^R\d{3}/)[0];
        }

        const tokens = modelo.split(/\s+/).filter(Boolean);
        const hasNumber = /\d/.test(modelo);
        const isKnownWord = KNOWN_WORD_MODELS.has(modelo.toUpperCase());
        const isKnownSingle = KNOWN_SINGLE_MODELS.has(modelo.toUpperCase());

        if (
            modelo.length > 35 ||
            (modelo.length < 2 && !isKnownSingle) ||
            tokens.length > 3 ||
            (!/[A-ZÀ-Ý]/i.test(modelo) && !isKnownSingle) ||
            (!hasNumber && !isKnownWord && !isKnownSingle)
        ) {
            return "";
        }

        return modelo;
    }

    /* ------------------------------------------------------------
       R — COR
       ------------------------------------------------------------ */

    function extractColor(source, findLineValue) {
        // O campo R pode aparecer na mesma linha de O.1 e O.2:
        // procura diretamente uma cor depois do identificador R.
        const colorMatch = source.match(
            /\bR\s*[:.)\-–]?\s*(BRANCO|PRETO|CINZENTO|CINZA|PRATA|AZUL|VERMELHO|VERDE|AMARELO|BEGE|CASTANHO|CASTANHA|LARANJA|DOURADO|BORDEAUX|ROXO)\b/i
        );

        const colorValueRaw = colorMatch ? colorMatch[1] : findLineValue(/^R\s*[:.)\-–]?\s*(.*)$/i);

        const colorValue = String(colorValueRaw)
            .replace(/\s+E\s+OUTRAS?\b[\s\S]*$/i, "")
            .split(/[;,/]/)[0]
            .trim();

        return firstRuleMatch(COLOR_RULES, colorValue);
    }

    /* ------------------------------------------------------------
       PONTO DE ENTRADA
       ------------------------------------------------------------ */

    /** Devolve { matricula, marca, modelo, ano, cor }. */
    function parse(text) {
        const source = String(text || "")
            .replace(/\u0000/g, "")
            .replace(/\r\n?/g, "\n")
            .replace(/ /g, " ");

        const lines = source.split("\n")
            .map(line => line.replace(/[\t ]+/g, " ").trim())
            .filter(Boolean);

        // Primeiro valor de uma linha que começa pelo código do campo.
        const findLineValue = codeRegex => {
            for (const line of lines) {
                const match = line.match(codeRegex);
                if (match && match[1]) return match[1].trim();
            }
            return "";
        };

        return {
            matricula: extractPlate(source, findLineValue),
            marca: extractMake(source, findLineValue),
            modelo: extractModel(source, findLineValue),
            ano: extractYear(source, findLineValue),
            cor: extractColor(source, findLineValue)
        };
    }

    root.CTDuaParser = { parse };

})(globalThis);
