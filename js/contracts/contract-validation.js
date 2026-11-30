/* ============================================================
   CARTRACK — CONTRATOS / VALIDAÇÃO DAS VIATURAS

   Decide quando mostrar avisos nos campos Matrícula e Modelo
   e qual o texto do aviso.

   Regra (v2.0.4): os avisos não aparecem por defeito. Só surgem
   quando:
   - a confiança OCR do campo é inferior a 75%; ou
   - a viatura é provisória (DUA sem matrícula reconhecida),
     no campo Matrícula.

   Funções puras (sem DOM).

   Depende de: CTValidators
   Global exposto: CTContractValidation
   ============================================================ */

(function (root) {
    "use strict";

    const OCR_CONFIDENCE_THRESHOLD = 75;

    // Campos com aviso de confirmação.
    const WARNING_FIELDS = ["matricula", "modelo"];

    function isLowConfidence(vehicle, field) {
        const value = vehicle?.ocrConfidence?.[field];
        return Number.isFinite(value) && value < OCR_CONFIDENCE_THRESHOLD;
    }

    /** O campo deve mostrar aviso? */
    function needsWarning(vehicle, field) {
        if (!WARNING_FIELDS.includes(field)) return false;
        if (field === "matricula" && vehicle?.duaReview) return true;
        return isLowConfidence(vehicle, field);
    }

    /** Texto do aviso para o valor atual do campo. */
    function warningText(field, value, isProvisional = false) {
        const current = String(value || "").trim();

        if (field === "matricula") {
            if (!current) {
                return isProvisional
                    ? "A matrícula não foi reconhecida pelo OCR. Confirme o campo A do DUA e introduza-a manualmente."
                    : "Matrícula por preencher. Confirme-a no DUA antes de concluir o contrato.";
            }

            if (!root.CTValidators.isValidPortuguesePlate(current)) {
                return "A matrícula pode estar incorreta. Confirme os caracteres e o formato no DUA.";
            }

            return "Confirme a matrícula no DUA: o OCR pode confundir, por exemplo, O/0 e I/1.";
        }

        if (field === "modelo") {
            if (!current) {
                return "Modelo não identificado no DUA. Confirme o campo D.3 e preencha-o manualmente.";
            }

            if (current.length > 35 || !/^[A-Z0-9À-Ý][A-Z0-9À-Ý .\-/]{0,34}$/i.test(current)) {
                return "O modelo reconhecido pode estar incorreto. Confirme-o no campo D.3 do DUA.";
            }

            return "Confirme se o modelo corresponde exatamente ao campo D.3 do DUA.";
        }

        return "";
    }

    /** Aviso a mostrar ("" = sem aviso). */
    function warningFor(vehicle, field) {
        return needsWarning(vehicle, field)
            ? warningText(field, vehicle[field], Boolean(vehicle.duaReview))
            : "";
    }

    root.CTContractValidation = {
        OCR_CONFIDENCE_THRESHOLD,
        WARNING_FIELDS,
        warningFor
    };

})(globalThis);
