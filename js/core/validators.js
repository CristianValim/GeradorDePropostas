/* ============================================================
   CARTRACK — CORE / VALIDAÇÕES

   Validações formais reutilizadas por documentos e contratos.
   Funções puras (sem DOM).

   Global exposto: CTValidators
   ============================================================ */

(function (root) {
    "use strict";

    /** NIF/NIPC português: 9 algarismos e dígito de controlo módulo 11. */
    function isValidPortugueseNif(value) {
        const nif = String(value || "").replace(/\D/g, "");

        if (!/^\d{9}$/.test(nif)) return false;

        const digits = [...nif].map(Number);

        const sum = digits
            .slice(0, 8)
            .reduce((total, digit, index) => total + digit * (9 - index), 0);

        const remainder = sum % 11;
        const checkDigit = remainder < 2 ? 0 : 11 - remainder;

        return digits[8] === checkDigit;
    }

    /** Matrícula portuguesa (formatos antigos e atuais). */
    function isValidPortuguesePlate(value) {
        const compact = String(value || "")
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, "");

        return /^(?:\d{2}[A-Z]{2}\d{2}|[A-Z]{2}\d{2}[A-Z]{2}|\d{2}[A-Z]{2}\d{2}|[A-Z]{2}\d{4}|\d{4}[A-Z]{2})$/.test(compact);
    }

    // Comprimento oficial do IBAN por país (apenas os necessários).
    const IBAN_LENGTHS = { PT: 25 };

    /**
     * IBAN: comprimento do país e dígitos de controlo MOD 97 (ISO 13616).
     * Aceita espaços e hífens.
     */
    function isValidIban(value) {
        const iban = String(value || "").toUpperCase().replace(/[\s-]/g, "");

        if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(iban)) return false;

        const expectedLength = IBAN_LENGTHS[iban.slice(0, 2)];

        if (!expectedLength || iban.length !== expectedLength) return false;

        const rearranged = iban.slice(4) + iban.slice(0, 4);
        let remainder = 0;

        for (const char of rearranged) {
            const code = /[A-Z]/.test(char)
                ? String(char.charCodeAt(0) - 55)
                : char;

            for (const digit of code) {
                remainder = (remainder * 10 + Number(digit)) % 97;
            }
        }

        return remainder === 1;
    }

    root.CTValidators = {
        isValidPortugueseNif,
        isValidPortuguesePlate,
        isValidIban
    };

})(globalThis);
