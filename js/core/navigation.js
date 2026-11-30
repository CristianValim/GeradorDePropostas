/* ============================================================
   CARTRACK — CORE / NAVEGAÇÃO PRINCIPAL

   Alterna entre as vistas do painel lateral:
   Início (dashboard), Propostas, Contratos e Configurações.

   Os módulos podem reagir à entrada numa vista com onEnter(),
   sem que a navegação precise de os conhecer.

   Global exposto: CTNavigation
   ============================================================ */

(function (root) {
    "use strict";

    const { $ } = root.CTUtils;

    // Vista -> painel e botão da barra de navegação.
    const VIEWS = {
        dashboard: { panel: "dashboardPanel", tab: "tabDashboard" },
        proposals: { panel: "proposalsPanel", tab: "tabProposals" },
        contracts: { panel: "contractsPanel", tab: "tabContracts" },
        settings: { panel: "profileEditor", tab: "tabSettings" }
    };

    const enterHooks = {};

    function go(view) {
        if (!VIEWS[view]) return;

        Object.entries(VIEWS).forEach(([key, { panel, tab }]) => {
            const active = key === view;
            const panelElement = $(panel);
            const button = $(tab);

            if (panelElement) panelElement.hidden = !active;

            if (button) {
                button.classList.toggle("active", active);
                button.setAttribute("aria-selected", String(active));
            }
        });

        (enterHooks[view] || []).forEach(callback => callback());
    }

    /** Regista uma função a executar sempre que a vista é aberta. */
    function onEnter(view, callback) {
        (enterHooks[view] = enterHooks[view] || []).push(callback);
    }

    /** Liga os botões da barra de navegação. */
    function init() {
        Object.entries(VIEWS).forEach(([view, { tab }]) => {
            $(tab)?.addEventListener("click", () => go(view));
        });
    }

    root.CTNavigation = { init, go, onEnter };

})(globalThis);
