/* ============================================================
   CARTRACK — CORE / NORMALIZAÇÃO DE DADOS

   Normalizações de texto partilhadas pelos módulos de
   propostas, contratos e documentos. Funções puras (sem DOM).

   Global exposto: CTFormat
   ============================================================ */

(function (root) {
    "use strict";

    /**
     * Texto do contrato: sem espaços nas pontas e em MAIÚSCULAS (pt-PT).
     * Aplicado a empresa, gerente, morada, viaturas, IBAN, etc.
     */
    const toUpperText = value =>
        String(value ?? "").trim().toLocaleUpperCase("pt-PT");

    /**
     * Maiúsculas enquanto se escreve: NÃO remove espaços, para que
     * seja possível escrever nomes com várias palavras.
     */
    const toUpperLive = value => String(value ?? "").toLocaleUpperCase("pt-PT");

    /**
     * Nome da empresa vindo do CRM: quando chega todo em maiúsculas,
     * converte para "Título" (TRANSPORTES SILVA LDA -> Transportes Silva Lda).
     */
    function normalizeCompanyName(name) {
        name = (name || "").trim();

        if (name && name === name.toLocaleUpperCase("pt-PT")) {
            name = name.toLocaleLowerCase("pt-PT");

            name = name.replace(
                /(^|[\s-])(\p{L})/gu,
                (match, separator, letter) =>
                    separator + letter.toLocaleUpperCase("pt-PT")
            );
        }

        return name;
    }

    /** Matrícula sem separadores: "12-ab-34" -> "12AB34". */
    const compactPlate = value =>
        String(value || "")
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "");

    /**
     * Matrícula com hífens nos formatos 00-AA-00 e AA-00-AA.
     * Outros formatos são devolvidos compactos.
     */
    function formatPlate(value) {
        const compact = compactPlate(value);

        if (/^\d{2}[A-Z]{2}\d{2}$/.test(compact)) {
            return compact.replace(/^(\d{2})([A-Z]{2})(\d{2})$/, "$1-$2-$3");
        }

        if (/^[A-Z]{2}\d{2}[A-Z]{2}$/.test(compact)) {
            return compact.replace(/^([A-Z]{2})(\d{2})([A-Z]{2})$/, "$1-$2-$3");
        }

        return compact;
    }

    /** Cor da viatura: só a primeira cor, sem acentos nem "E OUTRAS". */
    function normalizeVehicleColor(color) {
        let value = String(color || "")
            .toUpperCase()
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .replace(/\s+/g, " ")
            .trim();

        // Remove o texto adicional do documento.
        value = value.replace(/\s+E\s+OUTRAS.*$/i, "");

        // Retira o identificador do campo R, se estiver presente.
        value = value.replace(/^R\s*[:.-]?\s*/i, "");

        // Mantém apenas a primeira cor identificada.
        return value.split(/[;,/]/)[0].trim();
    }

    root.CTFormat = {
        toUpperText,
        toUpperLive,
        normalizeCompanyName,
        compactPlate,
        formatPlate,
        normalizeVehicleColor
    };

})(globalThis);
