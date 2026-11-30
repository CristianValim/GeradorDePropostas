/* ============================================================
   CARTRACK — PROPOSTAS / CONTROLADOR DO MÓDULO

   Liga as ações da vista "Propostas":
   - importação do CRM (manual e automática ao mudar de lead);
   - serviços prontos e linhas personalizadas;
   - pré-visualização, geração do Word e limpeza.

   Depende de: CTProposalForm, CTProposalServices, CTDoc, CT,
               CTCrm, CTSettings, CTUtils
   Global exposto: CTProposals
   ============================================================ */

(function (root) {
    "use strict";

    const { $, downloadBlob, safeFileName } = root.CTUtils;
    const CT = root.CT;
    const Form = root.CTProposalForm;
    const Services = root.CTProposalServices;

    // Último lead importado (evita reimportar o mesmo lead).
    let lastLeadId = null;
    let autoImportTimer = null;

    /* ------------------------------------------------------------
       IMPORTAÇÃO DO CRM
       ------------------------------------------------------------ */

    async function importFromCrm({ silent = false, retries = 0 } = {}) {
        const { id, data } = await root.CTCrm.readActiveLead({ retries });

        if (!id) {
            if (!silent) Form.setStatus("Abre uma ficha de lead no CRM e tenta de novo.");
            return false;
        }

        if (!data) {
            if (!silent) Form.setStatus("Não encontrei os dados na página (espera que carregue e tenta de novo).");
            return false;
        }

        Form.applyCrmData(data);

        lastLeadId = id;
        await root.CTStorage.set({ [root.CTStorage.KEYS.PROPOSAL_LEAD_ID]: id });
        await Form.save();

        const missing = [
            ["nif", "NIF"],
            ["contact", "contacto"],
            ["vehicleCount", "nº de viaturas"]
        ]
            .filter(([key]) => !data[key])
            .map(([, label]) => label);

        Form.setStatus(
            "Importado do CRM." +
            (missing.length ? " Em falta no CRM: " + missing.join(", ") + "." : "")
        );

        return true;
    }

    /** Importa automaticamente quando é aberta uma ficha de lead diferente. */
    function autoImport() {
        clearTimeout(autoImportTimer);

        autoImportTimer = setTimeout(async () => {
            try {
                const id = await root.CTCrm.activeLeadId();

                if (id && id !== lastLeadId) {
                    await importFromCrm({ silent: true, retries: 10 });
                }
            } catch (error) {
                console.error("Erro na importação automática:", error);
            }
        }, 400);
    }

    /* ------------------------------------------------------------
       SERVIÇOS
       ------------------------------------------------------------ */

    async function onPresetSelected() {
        const select = $("servicePreset");
        const result = Services.addPreset(select.value);

        select.value = "";

        if (!result.added) {
            if (result.message) Form.setStatus(result.message);
            return;
        }

        await Form.save();

        if (result.message) Form.setStatus(result.message);
    }

    /* ------------------------------------------------------------
       PRÉ-VISUALIZAÇÃO E GERAÇÃO
       ------------------------------------------------------------ */

    async function openPreview() {
        await Form.save();

        const url = chrome.runtime.getURL("preview.html");

        try {
            // getContexts encontra páginas da própria extensão sem a permissão "tabs"
            // (chrome.tabs.query({ url }) devolvia sempre vazio e abria um separador novo).
            const [open] = await chrome.runtime.getContexts({
                contextTypes: ["TAB"],
                documentUrls: [url]
            });

            if (open && open.tabId >= 0) {
                await chrome.tabs.update(open.tabId, { active: true });
                await chrome.windows.update(open.windowId, { focused: true });
                return;
            }
        } catch (error) {
            console.warn("Não foi possível verificar a pré-visualização:", error);
        }

        chrome.tabs.create({ url });
    }

    async function generateDocument() {
        const button = $("generate");

        try {
            const state = Form.currentState();
            state.userProfile = await root.CTSettings.getProfile();

            const missing = CT.requiredMissing(state);

            if (missing.length) {
                Form.setStatus("Preenche: " + missing.join(", ") + ".");
                return;
            }

            const errors = CT.validate(state);

            if (errors.length) {
                Form.setStatus(errors[0]);
                return;
            }

            button.disabled = true;
            button.textContent = "A preparar documento…";

            const blob = await root.CTDoc.renderBlob(state);

            downloadBlob(blob, "Proposta Cartrack - " + safeFileName(state.company) + ".docx");

            await Form.save();

            Form.setStatus("Documento Word preenchido e descarregado.");

        } catch (error) {
            Form.setStatus("Erro ao gerar: " + error.message);
            console.error("Erro na geração do documento:", error);

        } finally {
            button.disabled = false;
            button.textContent = "Gerar documento Word preenchido";
        }
    }

    async function clearProposal() {
        lastLeadId = null;
        await Form.clear();
    }

    /* ------------------------------------------------------------
       INICIALIZAÇÃO
       ------------------------------------------------------------ */

    function init() {
        Form.init();

        $("addRow").addEventListener("click", () => Services.addEmptyRow());
        $("servicePreset").addEventListener("change", onPresetSelected);
        $("importCrm").addEventListener("click", () => importFromCrm({ retries: 3 }));
        $("preview").addEventListener("click", openPreview);
        $("generate").addEventListener("click", generateDocument);
        $("clear").addEventListener("click", clearProposal);

        root.CTCrm.onTabChange(autoImport);
    }

    /** Recupera a proposta guardada. */
    async function restore() {
        lastLeadId = await Form.restore();
    }

    root.CTProposals = {
        init,
        restore,
        /** Importa do CRM se estiver aberto um lead diferente do último. */
        checkCrmLead: autoImport
    };

})(globalThis);
