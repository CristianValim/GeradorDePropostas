/* ============================================================
   CARTRACK — CORE / ARMAZENAMENTO LOCAL

   Ponto único de acesso ao chrome.storage.local.

   As chaves são exatamente as das versões anteriores, para que
   os dados já guardados continuem a ser lidos sem migração:

   - Propostas:  company, nif, contact, date, vehicleCount,
                 template, greeting, clientType, term,
                 servicesByTpl, services (legado v1.2), leadId
                 (lista mantida em js/proposals/proposal-store.js)
   - Contratos:  contractData { contract*, vehicles[] }, contractLeadId
   - Definições: userProfile { name, phone, email, configured }

   Global exposto: CTStorage
   ============================================================ */

(function (root) {
    "use strict";

    const KEYS = Object.freeze({
        USER_PROFILE: "userProfile",
        CONTRACT_DATA: "contractData",
        CONTRACT_LEAD_ID: "contractLeadId",
        PROPOSAL_LEAD_ID: "leadId"
    });

    const area = () => chrome.storage.local;

    root.CTStorage = {
        KEYS,

        get: keys => area().get(keys),

        set: values => area().set(values),

        remove: keys => area().remove(keys),

        /** Lê um único valor (ou o valor por omissão). */
        async getValue(key, fallback = undefined) {
            const result = await area().get(key);
            return result[key] ?? fallback;
        },

        onChanged: listener => chrome.storage.onChanged.addListener(listener)
    };

})(globalThis);
