/* ============================================================
   CARTRACK — PROPOSTAS / SAUDAÇÃO AUTOMÁTICA (Sr. / Sra.)

   Determina o tratamento a partir do nome do contacto e gera
   a saudação da proposta: "Caro Sr. João Silva," / "Cara Sra. ...".

   Parte do namespace CT.
   ============================================================ */

(function (root) {
    "use strict";

    const strip = s =>
        s.normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .toLowerCase();

    // Nomes femininos que não terminam em "a".
    const FEM_EXCEPT = new Set([
        "ines", "beatriz", "isabel", "raquel", "rachel", "carmen",
        "mercedes", "merces", "ester", "esther", "ruth", "rute",
        "miriam", "sol", "luz", "leonor", "lurdes", "liz", "iris",
        "dolores", "soledade", "conceicao", "assuncao", "anunciacao",
        "natercia", "alice", "denise", "eunice", "bernardete", "odete",
        "anete", "ivone", "aline", "solange", "janete", "lisete",
        "claudete", "ivete", "jaqueline", "caroline", "madalene",
        "margarete", "gisele", "michele", "noemi", "naomi", "abigail",
        "edite", "judite", "vanessa", "jessica", "patricia", "ariane",
        "mariane", "adriane", "cristiane", "viviane", "luciane",
        "liliane", "tatiane", "sheila", "ingrid", "sarah", "sara",
        "ana", "joana", "maria"
    ]);

    // Nomes masculinos que não terminam em "o".
    const MASC_EXCEPT = new Set([
        "luca", "joshua", "nikita", "mika", "sasha", "jonas",
        "tomas", "andrea", "elias", "matias", "jose", "jorge",
        "guilherme", "alexandre", "henrique", "filipe", "felipe",
        "vicente", "tome", "clemente", "valente", "quim", "simone",
        "dave", "jake", "mike", "steve", "pierre"
    ]);

    const HONOR_F = /^(sra|dra|engª|eng\.ª|arqª|arq\.ª|profª|prof\.ª|d)\.?$/i;
    const HONOR_M = /^sr\.?$/i;
    const HONOR_NEUTRAL = /^(dr|eng|arq|prof|engenheiro|engenheira|arquiteto|arquiteta|professor|professora)\.?$/i;

    function guessTitle(name) {
        const parts = String(name || "").trim().split(/\s+/).filter(Boolean);

        if (!parts.length) return "Sr.";

        let skip = 0;

        // Tratamento no início do nome.
        if (parts.length > 1) {
            if (HONOR_F.test(parts[0])) return "Sra.";
            if (HONOR_M.test(parts[0])) return "Sr.";
            if (HONOR_NEUTRAL.test(parts[0])) skip = 1;
        }

        const first = strip(parts[skip]).replace(/[^a-z]/g, "");

        if (!first) return "Sr.";

        if (MASC_EXCEPT.has(first)) return "Sr.";
        if (FEM_EXCEPT.has(first)) return "Sra.";

        if (/cao$/.test(first)) return "Sra.";
        if (/a$/.test(first)) return "Sra.";
        if (/(ete|ice|ine|ele|ette)$/.test(first)) return "Sra.";

        return "Sr.";
    }

    /** Respeita uma escolha manual válida; caso contrário, deteta pelo nome. */
    function resolveTitle(state) {
        return state.greeting === "Sr." || state.greeting === "Sra."
            ? state.greeting
            : guessTitle(state.contact);
    }

    /** Saudação completa, sem repetir tratamentos já presentes no nome. */
    function greetingText(state) {
        const t = resolveTitle(state);
        const word = t === "Sra." ? "Cara" : "Caro";

        let name = String(state.contact || "").trim();
        const parts = name.split(/\s+/);

        if (parts.length > 1 && /^(sr|sra|d)\.?$/i.test(parts[0])) {
            // Remove tratamentos simples já presentes.
            parts.shift();
            name = parts.join(" ");

        } else if (
            parts.length > 1 &&
            (
                HONOR_NEUTRAL.test(parts[0]) ||
                /^(dra|engª|eng\.ª|arqª|arq\.ª|profª|prof\.ª)\.?$/i.test(parts[0])
            )
        ) {
            // Mantém tratamentos profissionais.
            return word + " " + name + ",";
        }

        return word + " " + t + " " + name + ",";
    }

    root.CT = Object.assign(root.CT || {}, {
        guessTitle,
        resolveTitle,
        greetingText
    });

})(globalThis);
