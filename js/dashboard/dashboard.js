/* ============================================================
   CARTRACK — DASHBOARD (vista "Início")

   Atalhos rápidos e resumo do estado dos módulos.
   O conteúdo do resumo é estático no sidepanel.html
   (#dashboardPanel); novos indicadores devem ser
   acrescentados aqui.

   Global exposto: CTDashboard
   ============================================================ */

(function (root) {
    "use strict";

    const { $ } = root.CTUtils;

    // Botão de atalho -> vista de destino.
    const QUICK_ACTIONS = {
        startProposal: "proposals",
        startContract: "contracts"
    };

    function init() {
        Object.entries(QUICK_ACTIONS).forEach(([buttonId, view]) => {
            $(buttonId)?.addEventListener("click", () => root.CTNavigation.go(view));
        });
    }

    root.CTDashboard = { init };

})(globalThis);
