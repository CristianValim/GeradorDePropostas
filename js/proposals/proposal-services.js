/* ============================================================
   CARTRACK — PROPOSTAS / EDITOR DA TABELA DE SERVIÇOS

   Desenha e edita as linhas de serviço da proposta ativa:
   descrição, preços, sub-pontos, reordenação (▲ ▼), remoção,
   linhas personalizadas e serviços prontos.

   Guarda a lista do modelo ativo; a troca de modelo e a
   gravação são feitas por proposal-form.js (via onChange).

   Depende de: CT (templates, rules, pricing), CTUtils
   Global exposto: CTProposalServices
   ============================================================ */

(function (root) {
    "use strict";

    const { $ } = root.CTUtils;
    const CT = root.CT;

    let services = [];
    let templateKey = "standard";
    let onChange = () => {};

    /** Define a lista ativa (sem copiar: é a mesma referência guardada por modelo). */
    function set(list, key) {
        services = list;
        templateKey = key;
    }

    const get = () => services;

    function sort() {
        services = CT.sortServices(services, templateKey);
    }

    /** Acrescenta uma linha e reaplica a ordenação automática. */
    function insert(svc) {
        services.push(svc);
        sort();
    }

    function addEmptyRow() {
        insert({ description: "", monthly: "", unit: "", bullets: [] });
        render();
        onChange();
    }

    const hasLine = regex => services.some(svc => regex.test(svc.description || ""));

    /**
     * Adiciona um serviço pronto, com as respetivas dependências.
     * Devolve { added, message }:
     *   added=false -> message explica porque não foi adicionado;
     *   added=true  -> message (opcional) informa de uma linha extra.
     */
    function addPreset(key) {
        if (!key || !CT.SERVICE_PRESETS[key]) return { added: false, message: "" };

        let message = "";

        // Câmara Extra: sem duplicados e garante o Dual Vision AI.
        if (key === "extracam") {
            if (hasLine(/câmara extra/i)) {
                return {
                    added: false,
                    message: "A linha Câmara Extra já existe (máximo de 2 câmaras extras)."
                };
            }

            if (!hasLine(/dual vision ai/i)) {
                insert({ ...CT.SERVICE_PRESETS.dualai, bullets: [] });
                message = "Adicionei também a linha Cartrack Dual Vision AI (obrigatória para a Câmara Extra).";
            }
        }

        // Inibição de arranque: garante o Driver ID e evita duplicados.
        if (key === "starter") {
            if (!hasLine(/driver\s*id/i)) {
                insert(CT.presetService("driverid"));
            }

            if (hasLine(/inibição de arranque/i)) {
                return { added: false, message: "A linha Inibição de Arranque já existe." };
            }
        }

        if (key === "driverid" && hasLine(/driver\s*id/i)) {
            return { added: false, message: "A linha Driver ID já existe." };
        }

        insert(CT.presetService(key));
        render();

        return { added: true, message };
    }

    /* ------------------------------------------------------------
       DESENHO DAS LINHAS
       ------------------------------------------------------------ */

    function makeButton(className, text, title, disabled, onClick) {
        const button = document.createElement("button");

        button.type = "button";
        if (className) button.className = className;
        button.textContent = text;
        if (title) button.title = title;
        button.disabled = Boolean(disabled);
        button.addEventListener("click", onClick);

        return button;
    }

    function swap(a, b) {
        [services[a], services[b]] = [services[b], services[a]];

        // Ordem manual: não reaplicar a ordenação automática.
        render();
        onChange();
    }

    function render() {
        const host = $("services");
        if (!host) return;

        host.replaceChildren();

        const template = CT.TEMPLATES[templateKey];

        services.forEach((svc, i) => {
            svc.bullets = svc.bullets || [];

            const wrap = document.createElement("div");
            wrap.className = "service";

            const row = document.createElement("div");
            row.className = "service-row";

            [
                ["description", "Serviço"],
                ["monthly", template.labels.monthly],
                ["unit", template.labels.unit]
            ].forEach(([key, placeholder]) => {
                const input = document.createElement("input");

                input.value = svc[key] ?? "";
                input.placeholder = placeholder;
                input.setAttribute("aria-label", placeholder);

                input.addEventListener("input", () => {
                    services[i][key] = input.value;
                    onChange();
                });

                if (key === "description") {
                    // Ao terminar de editar a descrição, reaplica a ordenação.
                    input.addEventListener("change", () => {
                        services[i][key] = input.value;
                        sort();
                        render();
                        onChange();
                    });
                } else {
                    input.addEventListener("change", () => {
                        input.value = services[i][key] = CT.fmtPrice(input.value);
                        onChange();
                    });
                }

                row.appendChild(input);
            });

            const mover = document.createElement("div");
            mover.className = "mover";
            mover.append(
                makeButton("", "▲", "Mover para cima", i === 0, () => {
                    if (i > 0) swap(i - 1, i);
                }),
                makeButton("", "▼", "Mover para baixo", i === services.length - 1, () => {
                    if (i < services.length - 1) swap(i + 1, i);
                })
            );
            row.appendChild(mover);

            row.appendChild(makeButton("remove", "×", "Remover linha", false, () => {
                services.splice(i, 1);
                render();
                onChange();
            }));

            wrap.appendChild(row);

            if (svc.bullets.length || svc._open) {
                const textarea = document.createElement("textarea");

                textarea.value = svc.bullets.join("\n");
                textarea.placeholder = "Sub-pontos desta linha (um por linha)";
                textarea.setAttribute("aria-label", "Sub-pontos");

                textarea.addEventListener("input", () => {
                    services[i].bullets = textarea.value.split("\n");
                    onChange();
                });

                wrap.appendChild(textarea);
            } else {
                wrap.appendChild(makeButton("subtoggle", "＋ sub-pontos", "", false, () => {
                    services[i]._open = true;
                    render();
                }));
            }

            host.appendChild(wrap);
        });
    }

    root.CTProposalServices = {
        /** onChange: chamado após qualquer alteração (agenda a gravação). */
        configure: options => { onChange = options.onChange || onChange; },
        set,
        get,
        render,
        addEmptyRow,
        addPreset
    };

})(globalThis);
