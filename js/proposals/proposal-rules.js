/* ============================================================
   CARTRACK — PROPOSTAS / REGRAS DE NEGÓCIO

   Funções puras (sem DOM) que decidem:
   - tipo de cliente e campos da capa (empresa / particular / fleet);
   - campos obrigatórios e validação dos serviços;
   - ordenação automática das linhas de serviço.

   Depende de: proposal-templates.js (CT.TEMPLATES)
   Parte do namespace CT.
   ============================================================ */

(function (root) {
    "use strict";

    const templateOf = state =>
        root.CT.TEMPLATES[state.template] || root.CT.TEMPLATES.standard;

    /* ------------------------------------------------------------
       TIPO DE CLIENTE E CAPA
       ------------------------------------------------------------ */

    // Lda, Limitada, Unipessoal, SA, S.A., SGPS ou CRL no fim do nome.
    const COMPANY_RE = /(?:^|[\s,])(?:lda|limitada|unipessoal|s\.?\s?a|sgps|crl)\.?\s*$/i;

    const isCompanyName = name => COMPANY_RE.test(String(name || "").trim());

    /**
     * fleet   = modelos que não são Vision
     * company = Vision para empresas
     * person  = Vision para particulares e TVDE
     */
    function coverMode(state) {
        const t = templateOf(state);

        if (t.kind !== "vision") return "fleet";
        if (t.tvde) return "person";

        const type =
            state.clientType === "empresa" || state.clientType === "particular"
                ? state.clientType
                : (isCompanyName(state.company) ? "empresa" : "particular");

        return type === "empresa" ? "company" : "person";
    }

    function coverFields(state) {
        const m = coverMode(state);

        if (m === "person") {
            return [["Nome", state.company], ["Data", state.date]];
        }

        if (m === "company") {
            return [
                ["Empresa", state.company],
                ["Nº Contribuinte", state.nif],
                ["A/c", state.contact],
                ["Data", state.date]
            ];
        }

        return [
            ["Empresa", state.company],
            ["NIF", state.nif],
            ["Contacto", state.contact],
            ["Data", state.date]
        ];
    }

    /** Nomes dos campos obrigatórios ainda vazios. */
    function requiredMissing(state) {
        const t = templateOf(state);
        const m = coverMode(state);

        const need = [
            ["company", m === "person" ? "nome" : "empresa"],
            ["date", "data"]
        ];

        if (m !== "person") {
            need.push(
                ["nif", "NIF"],
                ["contact", m === "company" ? "a/c" : "contacto"]
            );
        }

        if (!t.tvde) {
            need.push(["vehicleCount", "quantidade"]);
        }

        return need
            .filter(([k]) => !String(state[k] || "").trim())
            .map(x => x[1]);
    }

    /* ------------------------------------------------------------
       SERVIÇOS
       ------------------------------------------------------------ */

    const hasCan = svcs => svcs.some(s => /can[\s-]?bus/i.test(s.description || ""));

    /** Garante todas as propriedades e sub-pontos limpos. */
    const cleanSvcs = svcs =>
        (svcs || []).map(s => ({
            description: s.description || "",
            monthly: s.monthly || "",
            unit: s.unit || "",
            bullets: (s.bullets || []).map(x => String(x).trim()).filter(Boolean)
        }));

    /** Erros de compatibilidade entre serviços e modelo. */
    function validate(state) {
        const t = templateOf(state);
        const errs = [];

        if (!state.services || !state.services.length) {
            errs.push("Adiciona pelo menos uma linha de serviço.");
        } else {
            if (t.requireCan && !hasCan(state.services)) {
                errs.push("Este modelo exige a linha «Ligação CAN-BUS» na tabela.");
            }

            if (t.forbidCan && hasCan(state.services)) {
                errs.push("O modelo CN5 não tem ligação CAN-BUS: remove essa linha da tabela.");
            }
        }

        const services = state.services || [];

        if (
            services.some(s => /câmara extra/i.test(s.description || "")) &&
            !services.some(s => /dual vision ai/i.test(s.description || ""))
        ) {
            errs.push("A Câmara Extra requer a linha Cartrack Dual Vision AI.");
        }

        return errs;
    }

    /* ------------------------------------------------------------
       ORDENAÇÃO AUTOMÁTICA (modelos Fleet)
       0 = Instalação / Sistema Base / Ligação CAN-BUS
       1 = restantes serviços
       2 = Lembretes
       3 = Formação da Plataforma
       ------------------------------------------------------------ */

    function serviceGroup(svc) {
        const description = (svc.description || "")
            .trim()
            .toLocaleLowerCase("pt-PT")
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "");

        if (description.startsWith("lembretes")) return 2;

        if (
            description.startsWith("formacao na plataforma") ||
            description.startsWith("formacao da plataforma")
        ) {
            return 3;
        }

        if (
            description === "instalacao" ||
            description.startsWith("sistema base") ||
            description.startsWith("ligacao can-bus")
        ) {
            return 0;
        }

        return 1;
    }

    /** Ordena por grupo, preservando a ordem relativa. Vision não é ordenado. */
    function sortServices(services, templateKey) {
        if (root.CT.TEMPLATES[templateKey]?.kind === "vision") {
            return services;
        }

        return services
            .map((svc, index) => ({ svc, index, group: serviceGroup(svc) }))
            .sort((a, b) => a.group - b.group || a.index - b.index)
            .map(item => item.svc);
    }

    root.CT = Object.assign(root.CT || {}, {
        isCompanyName,
        coverMode,
        coverFields,
        requiredMissing,
        hasCan,
        cleanSvcs,
        validate,
        serviceGroup,
        sortServices
    });

})(globalThis);
