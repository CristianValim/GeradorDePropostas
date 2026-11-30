/* ============================================================
   CARTRACK — CORE / ARRANQUE DA EXTENSÃO

   Último script carregado pelo sidepanel.html. Inicializa os
   módulos por ordem e recupera os dados guardados.

   Nenhum outro ficheiro executa lógica no carregamento: cada
   módulo apenas se regista e espera pelo seu init().
   ============================================================ */

(function (root) {
    "use strict";

    const { $ } = root.CTUtils;

    function showError(message) {
        const status = $("status");
        if (status) status.textContent = message;
    }

    async function start() {
        // 1. Ligar a interface de cada módulo.
        root.CTNavigation.init();
        root.CTDashboard.init();
        root.CTSettings.init();
        root.CTProposals.init();
        root.CTDocumentAI.init();
        root.CTContracts.init();

        // 2. Abrir no Início; os dados são recuperados em segundo plano.
        root.CTNavigation.go("dashboard");

        // 3. A assinatura é obrigatória antes de usar a extensão.
        if (!(await root.CTSettings.ensureProfile())) {
            showError("É necessário configurar os seus dados para utilizar a extensão.");
            return;
        }

        // 4. Recuperar os dados guardados.
        await root.CTSettings.loadForm();
        await root.CTProposals.restore();
        await root.CTContracts.restore();

        // 5. Importar automaticamente se estiver aberto um novo lead no CRM.
        root.CTProposals.checkCrmLead();
    }

    start().catch(error => {
        console.error("Erro ao inicializar a extensão:", error);
        showError("Erro ao carregar a extensão: " + error.message);
    });

})(globalThis);
