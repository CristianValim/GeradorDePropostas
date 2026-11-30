/* ============================================================
   CARTRACK — DOCUMENTOS / EXTRAÇÃO DE IBAN

   Procura um IBAN português (PT + 23 algarismos) no texto de
   um comprovativo (texto selecionável ou OCR).

   Regras:
   - Só são corrigidas confusões comuns do OCR entre letras e
     algarismos, e apenas na parte numérica (depois de "PT").
   - O IBAN só é aceite se tiver 25 caracteres e o dígito de
     controlo MOD 97 for válido. Nunca é devolvido um valor
     duvidoso como válido.
   - Os espaços encontrados no documento são preservados.

   Função pura (sem DOM).

   Depende de: CTValidators
   Global exposto: CTIbanParser
   ============================================================ */

(function (root) {
    "use strict";

    // Caracteres que o OCR costuma confundir com algarismos.
    const OCR_DIGIT_FIXES = {
        O: "0", Q: "0", D: "0",
        I: "1", L: "1", "|": "1",
        Z: "2",
        S: "5",
        B: "8"
    };

    const DIGIT_LIKE = "0-9OQDILlZSB|";

    // "PT" seguido de 23 caracteres numéricos (ou confundíveis),
    // com espaços, pontos ou hífens opcionais entre eles.
    const CANDIDATE_RE = new RegExp(
        `P[ \\t]?T(?:[ \\t.-]*[${DIGIT_LIKE}]){23}(?![${DIGIT_LIKE}])`,
        "gi"
    );

    /** Corrige a parte numérica preservando os separadores. */
    function fixDigits(raw) {
        const prefix = raw.match(/^P[ \t]?T/i)[0];
        const rest = raw.slice(prefix.length);

        return prefix.toUpperCase() + rest.replace(/[A-Za-z|]/g, char =>
            OCR_DIGIT_FIXES[char.toUpperCase()] ?? char
        );
    }

    /**
     * Devolve:
     *   { found: false }                       — nenhum IBAN no texto
     *   { found: true, valid: true, iban }      — IBAN validado (MOD 97)
     *   { found: true, valid: false, raw }      — candidato que não valida
     */
    function extract(text) {
        const source = String(text || "").replace(/ /g, " ");
        const candidates = source.match(CANDIDATE_RE) || [];

        if (!candidates.length) return { found: false };

        for (const raw of candidates) {
            const iban = fixDigits(raw.trim());

            if (root.CTValidators.isValidIban(iban)) {
                return { found: true, valid: true, iban };
            }
        }

        return { found: true, valid: false, raw: candidates[0].trim() };
    }

    root.CTIbanParser = { extract };

})(globalThis);
