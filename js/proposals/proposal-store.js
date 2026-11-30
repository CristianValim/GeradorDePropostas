/* ============================================================
   CARTRACK — PROPOSTAS / DADOS GUARDADOS

   Chaves da proposta no chrome.storage.local e conversão dos
   dados guardados para o "estado" usado pelo gerador Word.
   Partilhado pelo painel lateral e pela pré-visualização.

   Global exposto: CTStore
   ============================================================ */

(function (root) {
    "use strict";

    // Campos do cliente (IDs dos inputs = chaves no storage).
    const FIELDS = ["company", "nif", "contact", "date", "vehicleCount"];

    // Todas as chaves guardadas por uma proposta.
    const KEYS = [
        ...FIELDS,
        "template",
        "greeting",
        "clientType",
        "term",
        "servicesByTpl",
        "services", // legado v1.2 (lista única de serviços)
        "leadId"
    ];

    /**
     * Converte os dados guardados num estado completo.
     * placeholders: true preenche campos vazios com "[Nome da empresa]", etc.
     */
    function toState(saved, { placeholders = false } = {}) {
        const CT = root.CT;

        const template = CT.TEMPLATES[saved.template] ? saved.template : "standard";

        let byTpl = saved.servicesByTpl;

        // Compatibilidade com v1.2: lista única de serviços.
        if (!byTpl && Array.isArray(saved.services)) {
            byTpl = { standard: saved.services };
        }

        const svcs = (byTpl && byTpl[template]) || CT.TEMPLATES[template].defaults();

        const ph = (v, p) => (v && String(v).trim()) || (placeholders ? p : "");

        return {
            template,

            company: ph(saved.company, "[Nome da empresa]"),
            nif: ph(saved.nif, "[NIF]"),
            contact: ph(saved.contact, "[Contacto]"),
            date: ph(saved.date, "[Data]"),
            vehicleCount: ph(saved.vehicleCount, "[N]"),

            greeting: saved.greeting || "auto",
            clientType: saved.clientType || "auto",
            term: saved.term || "36",

            services: CT.cleanSvcs(svcs)
        };
    }

    root.CTStore = { FIELDS, KEYS, toState };

})(globalThis);
