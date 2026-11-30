/* ============================================================
   CARTRACK — PROPOSTAS / FORMATAÇÃO DE PREÇOS

   Converte valores para o formato português usado nas tabelas:
   9,00 € | 1.500,00 € | OFERTA | N.A

   Parte do namespace CT (partilhado com a pré-visualização e
   o gerador Word).
   ============================================================ */

(function (root) {
    "use strict";

    // Espaço não separável antes do € nos documentos Word.
    const NBSP = " ";

    function fmtPrice(raw) {
        const s0 = String(raw ?? "").trim();

        if (!s0) return "";

        const up = s0.toUpperCase().replace(/\s+/g, "");

        if (up === "OFERTA") return "OFERTA";

        if (["N.A", "N.A.", "NA", "N/A", "N.D", "ND"].includes(up)) {
            return "N.A";
        }

        // Valor numérico e eventuais asteriscos (ex.: 100,00 €*).
        const m = s0.match(/^€?\s*(-?\d[\d.,\s]*)\s*€?\s*(\*+)?$/);

        // Texto livre: mantém o original.
        if (!m) return s0;

        let n = m[1].replace(/\s/g, "");

        const lastDot = n.lastIndexOf(".");
        const lastComma = n.lastIndexOf(",");

        if (lastDot > -1 && lastComma > -1) {
            // Os dois separadores: o último é o decimal.
            n = lastComma > lastDot
                ? n.replace(/\./g, "").replace(",", ".")
                : n.replace(/,/g, "");

        } else if (lastComma > -1) {
            // Só vírgula: separador decimal.
            n = n.replace(/\./g, "").replace(",", ".");

        } else if (lastDot > -1 && /^-?\d{1,3}(\.\d{3})+$/.test(n)) {
            // Só ponto, em grupos de 3: separador de milhares.
            n = n.replace(/\./g, "");
        }

        const v = Number(n);

        if (!Number.isFinite(v)) return s0;

        let [int, dec] = v.toFixed(2).split(".");

        int = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

        return int + "," + dec + " €" + (m[2] || "");
    }

    const isOferta = v => String(v || "").trim().toUpperCase() === "OFERTA";

    const hasNumber = v => /\d/.test(String(v || ""));

    // No Word, impede que o € fique sozinho na linha seguinte.
    const forDoc = v => String(v || "").replace(/ €/g, NBSP + "€");

    root.CT = Object.assign(root.CT || {}, {
        NBSP,
        fmtPrice,
        isOferta,
        hasNumber,
        forDoc
    });

})(globalThis);
