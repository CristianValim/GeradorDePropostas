/* ============================================================
   CARTRACK — CONTRATOS / CONTROLADOR DO MÓDULO

   Liga a vista "Contratos":
   - recebe os dados extraídos pelo módulo de documentos
     (Certidão, DUA, listagem de viaturas, IBAN) e aplica-os;
   - importação do CRM, adicionar viatura e limpar dados
     (com o modal de confirmação da extensão).

   A geração do PDF do contrato ainda não está ligada à
   interface (ver contract-registry.js / contract-generator.js).

   Depende de: CTContractForm, CTContractVehicles, CTEvents,
               CTCrm, CTDialog, CTUtils
   Global exposto: CTContracts
   ============================================================ */

(function (root) {
    "use strict";

    const { $ } = root.CTUtils;
    const { NAMES, on } = root.CTEvents;
    const Form = root.CTContractForm;
    const Vehicles = root.CTContractVehicles;

    /* ------------------------------------------------------------
       DADOS VINDOS DOS DOCUMENTOS

       Cada ouvinte devolve { ok, message } através de
       event.detail.waitUntil(); o módulo de documentos junta as
       mensagens ao resumo final da análise.
       ------------------------------------------------------------ */

    /** Regista o trabalho do ouvinte para que o emissor espere por ele. */
    function respond(event, work) {
        const promise = work();
        event.detail?.waitUntil?.(promise);
        return promise;
    }

    async function applyCertificate(candidates) {
        try {
            const result = await Form.applyCertificate(candidates || {});

            return result.applied > 0
                ? {
                    ok: true,
                    message: `Certidão analisada: ${result.applied} campo(s) preenchido(s). ` +
                        "Revê e valida os dados diretamente nos campos do contrato."
                }
                : {
                    ok: false,
                    message: "A certidão foi lida, mas não foram identificados dados suficientes para preencher o contrato."
                };
        } catch (error) {
            console.error("[Cartrack Contratos] Erro ao aplicar a certidão:", error);
            return { ok: false, message: "O documento foi lido, mas ocorreu um erro ao preencher os campos." };
        }
    }

    async function applyDua(candidate, confidence) {
        if (!candidate) return { ok: false, message: "O DUA não tem dados para aplicar." };

        let result;

        try {
            result = Vehicles.applyDua(candidate, confidence);
        } catch (error) {
            console.error("[Cartrack DUA] Erro ao aplicar os dados:", error);
            return { ok: false, message: `O DUA foi reconhecido, mas não foi possível aplicar os dados: ${error.message}` };
        }

        try {
            await Form.save();
        } catch (error) {
            console.error("[Cartrack DUA] Erro ao guardar viatura:", error);
            return { ok: false, message: "Os dados do DUA foram reconhecidos, mas ocorreu um erro ao guardá-los." };
        }

        if (!result.hasValidPlate) {
            Form.setStatus("DUA importado para revisão. Confirma e corrige a matrícula da viatura.");

            return {
                ok: false,
                message: `${result.created ? "Viatura provisória criada" : "Viatura provisória atualizada"}. ` +
                    `${result.applied} outro(s) campo(s) preenchido(s). ` +
                    "A matrícula não foi validada. Confirma-a manualmente no DUA."
            };
        }

        Form.setStatus(result.created
            ? "DUA importado. A viatura foi adicionada ao contrato."
            : "DUA importado. Os dados da viatura existente foram atualizados.");

        const action = result.created ? "Nova viatura adicionada" : "Viatura existente atualizada";
        const fieldsText = result.applied
            ? `${result.applied} outro(s) campo(s) preenchido(s)`
            : "apenas a matrícula foi validada";

        return { ok: true, message: `${action}: ${result.plate} — ${fieldsText}.` };
    }

    async function applyVehicleList(list) {
        try {
            const { created, updated } = Vehicles.applyList(list);

            await Form.save();

            Form.setStatus(
                `${list.length} viatura(s) importada(s) da listagem. ` +
                "Confirma os dados antes de gerar o contrato."
            );

            return {
                ok: true,
                message: `Listagem processada: ${list.length} viatura(s) identificada(s). ` +
                    `${created} adicionada(s) e ${updated} atualizada(s).`
            };
        } catch (error) {
            console.error("[Cartrack Listagem] Erro ao importar viaturas:", error);
            return { ok: false, message: `Não foi possível importar a listagem: ${error.message}` };
        }
    }

    async function applyIban(iban) {
        return await Form.applyIban(String(iban || "").trim())
            ? { ok: true, message: "IBAN identificado, validado e preenchido automaticamente." }
            : { ok: false, message: "O IBAN foi identificado, mas não foi possível preenchê-lo." };
    }

    /* ------------------------------------------------------------
       AÇÕES DA VISTA
       ------------------------------------------------------------ */

    async function importFromCrm() {
        const button = $("importContractCrm");
        if (!button) return;

        button.disabled = true;
        button.textContent = "A importar dados...";

        try {
            const { id, data } = await root.CTCrm.readActiveLead({ rethrow: true });

            if (!id) {
                Form.setStatus("Abre uma ficha de lead no CRM e tenta novamente.");
                return;
            }

            if (!data) {
                Form.setStatus("Não foi possível encontrar os dados do cliente no CRM.");
                return;
            }

            await Form.applyCrm(data);
            await root.CTStorage.set({ [root.CTStorage.KEYS.CONTRACT_LEAD_ID]: id });

            Form.setStatus("Dados importados do CRM. Completa os campos em falta.");

        } catch (error) {
            console.error("Erro ao importar contrato:", error);
            Form.setStatus("Erro ao importar dados: " + error.message);

        } finally {
            button.disabled = false;
            button.textContent = "↻ Importar dados do CRM";
        }
    }

    async function clearContract() {
        const confirmed = await root.CTDialog.confirm({
            modalId: "clearContractConfirm",
            confirmId: "confirmClearContract",
            cancelId: "cancelClearContract",
            fallbackMessage: "Tens a certeza de que pretendes limpar todos os dados do contrato?"
        });

        if (!confirmed) return;

        await Form.clear();
        Form.setStatus("Dados do contrato limpos.");
    }

    /* ------------------------------------------------------------
       INICIALIZAÇÃO
       ------------------------------------------------------------ */

    function init() {
        Vehicles.configure({ onChange: Form.saveInBackground });
        Form.init();

        $("addContractVehicle")?.addEventListener("click", () => Vehicles.add());
        $("clearContract")?.addEventListener("click", clearContract);
        $("importContractCrm")?.addEventListener("click", importFromCrm);

        on(NAMES.CERTIFICATE_EXTRACTED, event =>
            respond(event, () => applyCertificate(event.detail.candidates)));

        on(NAMES.DUA_EXTRACTED, event =>
            respond(event, () => applyDua(event.detail.vehicle, event.detail.confidence)));

        on(NAMES.VEHICLE_LIST_EXTRACTED, event =>
            respond(event, () => applyVehicleList(event.detail.vehicles || [])));

        on(NAMES.IBAN_EXTRACTED, event =>
            respond(event, () => applyIban(event.detail.iban)));
    }

    root.CTContracts = {
        init,
        restore: () => Form.restore()
    };

})(globalThis);
