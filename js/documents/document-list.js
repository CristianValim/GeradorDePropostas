/* ============================================================
   CARTRACK — DOCUMENTOS / LISTA DE DOCUMENTOS (interface)

   Desenha os cartões dos documentos da sessão: ícone do tipo,
   nome, tamanho, estado, ações (ver original, substituir,
   remover) e barra de progresso individual.

   Só trata do DOM. O estado e as ações vêm de document-ai.js.

   Depende de: CTUtils, CTDocumentReader (ACCEPT)
   Global exposto: CTDocumentList
   ============================================================ */

(function (root) {
    "use strict";

    const { $ } = root.CTUtils;

    const ICON_PATHS = {
        certificate: '<path d="M3 21h18"/><path d="M5 21V5l7-2 7 2v16"/><path d="M9 9h6M9 13h6"/>',
        dua: '<path d="M5 17h14l1-5-2-5H6l-2 5 1 5Z"/><path d="M7 17v2m10-2v2M7 12h10"/><circle cx="7.5" cy="16" r="1"/><circle cx="16.5" cy="16" r="1"/>',
        iban: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/><path d="M6 15h4"/>',
        unknown: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/>'
    };

    const iconSvg = kind =>
        `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON_PATHS[kind] || ICON_PATHS.unknown}</svg>`;

    // Elementos da barra de progresso de cada ficheiro (atualização sem redesenhar).
    let progressElements = new Map();

    function button(text, className, disabled, onClick, title = "") {
        const element = document.createElement("button");

        element.type = "button";
        element.className = className;
        element.textContent = text;
        element.disabled = disabled;
        if (title) element.title = title;
        element.addEventListener("click", onClick);

        return element;
    }

    function createProgress(state) {
        const wrapper = document.createElement("div");
        wrapper.className = "document-item-progress";

        const header = document.createElement("div");
        header.className = "document-item-progress-header";

        const label = document.createElement("span");
        const percent = document.createElement("span");
        header.append(label, percent);

        const track = document.createElement("div");
        track.className = "document-item-progress-track";
        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-valuemin", "0");
        track.setAttribute("aria-valuemax", "100");

        const fill = document.createElement("div");
        fill.className = "document-item-progress-fill";
        track.append(fill);

        wrapper.append(header, track);

        const elements = { wrapper, label, percent, track, fill };
        applyProgress(elements, state);

        return elements;
    }

    function applyProgress(elements, state) {
        const value = Math.max(0, Math.min(100, Math.round(Number(state.progress) || 0)));
        const text = state.progressLabel || state.label || "";

        elements.label.textContent = text;
        elements.label.title = text;
        elements.percent.textContent = `${value}%`;
        elements.fill.style.width = `${value}%`;
        elements.track.setAttribute("aria-valuenow", String(value));
        elements.track.setAttribute("aria-label", text);
    }

    /**
     * Desenha a lista.
     * files:    File[]
     * getState: file -> { status, label, kind, progress, progressLabel }
     * busy:     true durante a análise (bloqueia as ações)
     * actions:  { onReplace(file, replacement), onRemove(file) }
     */
    function render(files, getState, busy, actions) {
        const host = $("aiDocumentList");
        if (!host) return;

        host.replaceChildren();
        progressElements = new Map();

        files.forEach(file => {
            const state = getState(file);
            const kind = state.kind || "unknown";

            const card = document.createElement("article");
            card.className = "document-card";
            card.dataset.state = state.status;

            const icon = document.createElement("span");
            icon.className = `document-type-icon type-${kind}`;
            icon.innerHTML = iconSvg(kind);

            const details = document.createElement("div");
            details.className = "document-card-details";

            const name = document.createElement("strong");
            name.className = "document-file-name";
            name.textContent = file.name;

            const meta = document.createElement("span");
            meta.className = "document-file-meta";
            meta.textContent = `${(file.size / 1024 / 1024).toFixed(2)} MB · ${state.label}`;

            details.append(name, meta);

            const actionsBox = document.createElement("div");
            actionsBox.className = "document-card-actions";

            actionsBox.append(
                button("Ver original", "document-action", busy, () => {
                    const url = URL.createObjectURL(file);
                    window.open(url, "_blank", "noopener");
                    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
                }),

                button("Substituir", "document-action", busy, () => {
                    const picker = document.createElement("input");
                    picker.type = "file";
                    picker.accept = root.CTDocumentReader.ACCEPT;
                    picker.addEventListener("change", () => {
                        const replacement = picker.files?.[0];
                        if (replacement) actions.onReplace(file, replacement);
                    });
                    picker.click();
                }),

                button("Remover", "document-action document-remove", busy,
                    () => actions.onRemove(file), `Remover ${file.name}`)
            );

            card.append(icon, details, actionsBox);

            // Barra de progresso só depois de o documento entrar em análise.
            if (state.status !== "pending") {
                const progress = createProgress(state);
                card.append(progress.wrapper);
                progressElements.set(file, progress);
            }

            host.append(card);
        });
    }

    /** Atualiza só a barra de progresso de um documento. */
    function updateProgress(file, state) {
        const elements = progressElements.get(file);
        if (elements) applyProgress(elements, state);
    }

    root.CTDocumentList = { render, updateProgress };

})(globalThis);
