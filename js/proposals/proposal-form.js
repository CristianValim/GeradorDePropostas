/* ============================================================
   CARTRACK — PROPOSTAS / FORMULÁRIO E PERSISTÊNCIA

   - Seletor de modelo e troca de modelo (cada modelo guarda a
     sua própria lista de serviços em servicesByTpl).
   - Adaptação do formulário ao modelo e ao tipo de cliente.
   - Leitura do estado atual da proposta.
   - Gravação automática, recuperação e limpeza no storage.

   Depende de: CT, CTStore, CTProposalServices, CTUtils, CTFormat
   Global exposto: CTProposalForm
   ============================================================ */

(function (root) {
    "use strict";

    const { $, today } = root.CTUtils;
    const { normalizeCompanyName } = root.CTFormat;
    const CT = root.CT;
    const Services = root.CTProposalServices;
    const { FIELDS, KEYS } = root.CTStore;

    let currentTpl = "standard";
    let servicesByTpl = {};
    let saveTimer = null;

    const setStatus = message => { $("status").textContent = message; };

    /* ------------------------------------------------------------
       MODELO E ADAPTAÇÃO DO FORMULÁRIO
       ------------------------------------------------------------ */

    function fillTemplateSelect() {
        const select = $("template");
        if (!select) return;

        select.replaceChildren();

        CT.TEMPLATE_ORDER.forEach(key => {
            if (key === "---") {
                const separator = new Option("──────────", "");
                separator.disabled = true;
                select.appendChild(separator);
                return;
            }

            const template = CT.TEMPLATES[key];
            if (template) select.appendChild(new Option(template.label, key));
        });
    }

    function fillPresets() {
        const template = CT.TEMPLATES[currentTpl];
        if (!template) return;

        const menu = template.tvde
            ? []
            : CT.PRESET_MENU[template.kind === "vision" ? "vision" : "fleet"];

        const select = $("servicePreset");
        select.replaceChildren(new Option("Seleciona um serviço…", ""));
        menu.forEach(([key, label]) => select.appendChild(new Option(label, key)));

        $("presetLabel").hidden = !menu.length;
    }

    function applyLabels() {
        const template = CT.TEMPLATES[currentTpl];
        if (!template) return;

        $("countLabel").firstChild.textContent = template.labels.count;
        $("thMonthly").textContent = template.labels.monthly;
        $("thUnit").textContent = template.labels.unit;
    }

    /** Mostra/esconde campos conforme o modelo e o tipo de cliente. */
    function applyFormMode() {
        const template = CT.TEMPLATES[currentTpl];
        if (!template) return;

        const state = currentState();
        const mode = CT.coverMode(state);
        const vision = template.kind === "vision";

        $("clientTypeLabel").hidden = !(vision && !template.tvde);
        $("clientTypeHint").hidden = $("clientTypeLabel").hidden;

        if (!$("clientTypeHint").hidden) {
            const auto = $("clientType").value === "auto";

            $("clientTypeHint").textContent = auto
                ? (
                    state.company
                        ? "Detetado pelo nome: " + (mode === "company" ? "empresa" : "particular") + "."
                        : "Será detetado a partir do nome."
                )
                : "";

            $("clientTypeHint").hidden = !auto;
        }

        const person = mode === "person";

        $("companyLabel").firstChild.textContent = person ? "Nome" : "Nome da empresa";
        $("company").placeholder = person ? "Nome" : "Nome da empresa";

        $("nifLabel").hidden = person;
        $("contactLabel").hidden = person;
        $("contactLabel").firstChild.textContent = mode === "company" ? "A/c (contacto)" : "Contacto";

        fillPresets();
    }

    /** A saudação é sempre automática (Sr./Sra. pelo nome do contacto). */
    function resetGreeting() {
        $("greeting").value = "auto";
    }

    function activateTemplate(key) {
        currentTpl = key;
        Services.set(servicesByTpl[key] || CT.TEMPLATES[key].defaults(), key);
        $("template").value = key;
    }

    function switchTemplate(next) {
        if (!CT.TEMPLATES[next]) return;

        servicesByTpl[currentTpl] = Services.get();
        activateTemplate(next);

        applyLabels();
        Services.render();
        applyFormMode();
    }

    /* ------------------------------------------------------------
       ESTADO ATUAL
       ------------------------------------------------------------ */

    function currentState() {
        return {
            template: currentTpl,

            company: normalizeCompanyName($("company").value),
            nif: $("nif").value.trim(),
            contact: $("contact").value.trim(),

            date: $("date").value.trim(),
            vehicleCount: $("vehicleCount").value.trim(),

            greeting: $("greeting").value,
            clientType: $("clientType").value,
            term: $("term").value,

            services: CT.cleanSvcs(Services.get())
        };
    }

    /* ------------------------------------------------------------
       GRAVAÇÃO E RECUPERAÇÃO
       ------------------------------------------------------------ */

    async function save() {
        servicesByTpl[currentTpl] = Services.get();

        const data = {};

        FIELDS.forEach(field => {
            const element = $(field);
            if (element) data[field] = element.value;
        });

        data.servicesByTpl = servicesByTpl;
        data.template = currentTpl;
        data.term = $("term").value;
        data.greeting = $("greeting").value;
        data.clientType = $("clientType").value;

        await root.CTStorage.set(data);

        setStatus("Dados guardados automaticamente.");
    }

    function scheduleSave() {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(save, 250);
    }

    /** Recupera a proposta guardada. Devolve o leadId guardado (ou null). */
    async function restore() {
        const saved = await root.CTStorage.get(KEYS);

        FIELDS.forEach(field => {
            const element = $(field);
            if (element) element.value = saved[field] || "";
        });

        if (!$("date").value) $("date").value = today();

        $("term").value = saved.term || "36";
        $("greeting").value = saved.greeting || "auto";

        // Compatibilidade com v1.2: lista única de serviços.
        servicesByTpl = saved.servicesByTpl || (
            Array.isArray(saved.services) ? { standard: saved.services } : {}
        );

        activateTemplate(CT.TEMPLATES[saved.template] ? saved.template : "standard");

        $("clientType").value = saved.clientType || "auto";

        applyLabels();
        Services.render();
        resetGreeting();
        applyFormMode();

        return saved.leadId || null;
    }

    async function clear() {
        FIELDS.forEach(field => {
            const element = $(field);
            if (element) element.value = "";
        });

        servicesByTpl = {};
        Services.set(CT.TEMPLATES[currentTpl].defaults(), currentTpl);

        $("term").value = "36";
        $("greeting").value = "auto";
        $("clientType").value = "auto";
        $("date").value = today();

        Services.render();
        resetGreeting();
        applyFormMode();

        await root.CTStorage.remove([
            ...FIELDS,
            "services",
            "servicesByTpl",
            "term",
            "greeting",
            "clientType",
            "leadId"
        ]);

        setStatus("Proposta limpa.");
    }

    /** Aplica os dados lidos do CRM aos campos do cliente. */
    function applyCrmData(data) {
        ["company", "nif", "contact", "vehicleCount"].forEach(key => {
            $(key).value = key === "company" ? normalizeCompanyName(data[key]) : data[key];
        });

        resetGreeting();
        applyFormMode();
    }

    /* ------------------------------------------------------------
       EVENTOS DOS CAMPOS
       ------------------------------------------------------------ */

    function bindEvents() {
        FIELDS.forEach(field => $(field)?.addEventListener("input", scheduleSave));

        $("contact").addEventListener("input", resetGreeting);
        $("company").addEventListener("input", applyFormMode);

        $("clientType").addEventListener("change", () => {
            applyFormMode();
            scheduleSave();
        });

        $("term").addEventListener("change", scheduleSave);

        $("template").addEventListener("change", () => {
            switchTemplate($("template").value);
            scheduleSave();
        });
    }

    function init() {
        Services.configure({ onChange: scheduleSave });
        fillTemplateSelect();
        bindEvents();
    }

    root.CTProposalForm = {
        init,
        restore,
        save,
        scheduleSave,
        clear,
        currentState,
        applyCrmData,
        setStatus
    };

})(globalThis);
