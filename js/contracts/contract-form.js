/* ============================================================
   CARTRACK — CONTRATOS / DADOS DO CLIENTE E PERSISTÊNCIA

   - Campos do cliente (empresa, gerente, contactos, morada, IBAN),
     sempre normalizados para MAIÚSCULAS.
   - Gravação/recuperação em chrome.storage.local -> contractData
     (inclui contractData.vehicles, vindo de contract-vehicles.js).
   - Preenchimento a partir da Certidão Permanente, do IBAN e do CRM.

   Depende de: CTUtils, CTFormat, CTStorage, CTContractVehicles,
               CTCertificateParser (cleanText)
   Global exposto: CTContractForm
   ============================================================ */

(function (root) {
    "use strict";

    const { $, transformInputValue } = root.CTUtils;
    const { toUpperText, toUpperLive, normalizeCompanyName } = root.CTFormat;
    const { KEYS } = root.CTStorage;
    const Vehicles = root.CTContractVehicles;

    // IDs dos inputs = chaves em contractData.
    const CONTRACT_FIELDS = [
        "contractCompany",
        "contractNif",
        "contractContact",
        "contractPhone",
        "contractEmail",
        "contractStreet",
        "contractPostalCode",
        "contractLocality",
        "contractIban"
    ];

    // Campo da Certidão Permanente -> input do contrato.
    const CERTIFICATE_TARGETS = {
        company: "contractCompany",
        nif: "contractNif",
        manager: "contractContact",
        street: "contractStreet",
        postalCode: "contractPostalCode",
        locality: "contractLocality"
    };

    const setStatus = message => {
        const status = $("contractStatus");
        if (status) status.textContent = message;
    };

    /* ------------------------------------------------------------
       GRAVAÇÃO E RECUPERAÇÃO
       ------------------------------------------------------------ */

    async function save() {
        const contractData = await root.CTStorage.getValue(KEYS.CONTRACT_DATA, {});

        CONTRACT_FIELDS.forEach(id => {
            const element = $(id);

            if (!element) return;

            contractData[id] = toUpperText(element.value);

            // Não mexe no campo que está a ser editado (manteria o cursor
            // e os espaços finais enquanto se escreve).
            if (document.activeElement !== element) element.value = contractData[id];
        });

        contractData.vehicles = Vehicles.serialize();

        await root.CTStorage.set({ [KEYS.CONTRACT_DATA]: contractData });
    }

    /** Gravação em segundo plano (erros só na consola). */
    function saveInBackground() {
        save().catch(error => console.error("[Cartrack] Erro ao guardar o contrato:", error));
    }

    async function restore() {
        const contractData = await root.CTStorage.getValue(KEYS.CONTRACT_DATA);

        if (!contractData) {
            Vehicles.load([]);
            return;
        }

        CONTRACT_FIELDS.forEach(id => {
            const element = $(id);

            if (element && contractData[id] !== undefined) {
                element.value = toUpperText(contractData[id]);
            }
        });

        Vehicles.load(contractData.vehicles);
    }

    /** Limpa o formulário e os dados guardados do contrato. */
    async function clear() {
        CONTRACT_FIELDS.forEach(id => {
            const element = $(id);
            if (element) element.value = "";
        });

        Vehicles.clearAll();

        await root.CTStorage.remove([KEYS.CONTRACT_DATA, KEYS.CONTRACT_LEAD_ID]);
    }

    /* ------------------------------------------------------------
       PREENCHIMENTO AUTOMÁTICO
       ------------------------------------------------------------ */

    /** Preenche os campos com os dados da Certidão. Devolve { applied, missingInputs }. */
    async function applyCertificate(candidates) {
        let applied = 0;
        const missingInputs = [];

        Object.entries(CERTIFICATE_TARGETS).forEach(([key, id]) => {
            const candidate = candidates[key];
            if (!candidate?.value) return;

            const target = $(id);

            if (!target) {
                missingInputs.push(id);
                console.warn(`[Cartrack Contratos] Input não encontrado: ${id}`);
                return;
            }

            target.value = root.CTCertificateParser.cleanText(candidate.value).toLocaleUpperCase("pt-PT");
            applied++;
        });

        await save();

        return { applied, missingInputs };
    }

    async function applyIban(iban) {
        const input = $("contractIban");
        if (!iban || !input) return false;

        input.value = toUpperText(iban);
        await save();

        return true;
    }

    /**
     * Dados do CRM: empresa, NIF, telefone e e-mail.
     * O gerente não é substituído (vem da Certidão Permanente).
     */
    async function applyCrm(data) {
        $("contractCompany").value = toUpperText(normalizeCompanyName(data.company || ""));
        $("contractNif").value = toUpperText(data.nif || "");
        $("contractPhone").value = toUpperText(data.phone || "");
        $("contractEmail").value = toUpperText(data.email || "");

        await save();
    }

    /* ------------------------------------------------------------
       EVENTOS
       ------------------------------------------------------------ */

    function init() {
        // Maiúsculas enquanto se escreve e gravação automática.
        CONTRACT_FIELDS.forEach(id => {
            const element = $(id);
            if (!element) return;

            element.addEventListener("input", () => {
                transformInputValue(element, toUpperLive);
                saveInBackground();
            });
        });
    }

    root.CTContractForm = {
        init,
        save,
        saveInBackground,
        restore,
        clear,
        applyCertificate,
        applyIban,
        applyCrm,
        setStatus
    };

})(globalThis);
