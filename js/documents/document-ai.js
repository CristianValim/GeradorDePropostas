/* ============================================================
   CARTRACK — DOCUMENTOS / IMPORTAÇÃO E ANÁLISE (orquestrador)

   Fluxo de cada documento da sessão:
   1. Leitura do texto (document-reader.js: TXT, DOCX, PDF, OCR).
   2. Classificação (document-classifier.js).
   3. PDFs de DUA (ou não identificados): leitura por zonas (dua-ocr.js).
   4. Interpretação com o parser do tipo (certidão, DUA, listagem, IBAN).
   5. Emissão de um evento com os dados (core/events.js); o módulo
      de contratos aplica-os e responde com o resultado, que entra
      no resumo final.

   Mantém a lista de ficheiros da sessão (só em memória; os bytes
   não são guardados no chrome.storage) e o estado de cada um.

   PRIVACIDADE: tudo é processado localmente; o texto extraído
   não é guardado nem registado na consola.

   Depende de: CTDocumentReader, CTDocumentClassifier, CTDuaOcr,
               CT*Parser, CTDocumentList, CTEvents, CTUtils
   Global exposto: CTDocumentAI
   ============================================================ */

(function (root) {
    "use strict";

    const { $ } = root.CTUtils;
    const Reader = root.CTDocumentReader;
    const List = root.CTDocumentList;
    const { KINDS } = root.CTDocumentClassifier;
    const { NAMES, emit } = root.CTEvents;

    let selectedFiles = [];
    let isExtracting = false;
    const documentStates = new Map();

    const PENDING = () => ({ status: "pending", label: "A aguardar processamento" });

    /* ------------------------------------------------------------
       ESTADO E MENSAGENS
       ------------------------------------------------------------ */

    function setStatus(message, isError = false) {
        const status = $("aiDocumentStatus");
        if (!status) return;

        status.textContent = String(message || "");
        status.dataset.state = isError ? "error" : "normal";
    }

    const stateOf = file => documentStates.get(file) || PENDING();

    function setState(file, state) {
        documentStates.set(file, { progress: 0, ...state });
        renderList();
    }

    /** Atualiza a barra de progresso de um ficheiro sem redesenhar a lista. */
    function setProgress(file, percent, progressLabel) {
        const state = { ...stateOf(file), progress: percent, progressLabel };
        documentStates.set(file, state);
        List.updateProgress(file, state);
        if (progressLabel) setStatus(progressLabel);
    }

    /** Converte o progresso de uma fase (0–100) para o intervalo [from, to]. */
    const phase = (file, from, to) => ({ percent, label }) =>
        setProgress(file, from + (to - from) * (Math.max(0, Math.min(100, percent)) / 100), label);

    function renderList() {
        List.render(selectedFiles, stateOf, isExtracting, {
            onReplace: replaceFile,
            onRemove: removeFile
        });
    }

    function syncFileInput() {
        const input = $("aiDocumentFile");
        if (!input || typeof DataTransfer === "undefined") return;

        const transfer = new DataTransfer();
        selectedFiles.forEach(file => transfer.items.add(file));
        input.files = transfer.files;
    }

    function updateSelectionStatus() {
        const button = $("aiExtractDocument");
        if (button) button.disabled = !selectedFiles.length || isExtracting;

        const selected = $("aiSelectedFiles");
        if (selected) {
            selected.textContent = selectedFiles.length
                ? `${selectedFiles.length} documento(s) na sessão`
                : "";
        }

        if (!selectedFiles.length) setStatus("Seleciona ou arrasta documentos para começar.");
    }

    /* ------------------------------------------------------------
       GESTÃO DA LISTA DE FICHEIROS
       ------------------------------------------------------------ */

    const fileKey = file => `${file.name}:${file.size}:${file.lastModified}`;

    function addFiles(files) {
        const incoming = Array.from(files || []);
        const invalid = incoming.find(file => Reader.rejectionReason(file));

        if (invalid) {
            setStatus(`${invalid.name}: ${Reader.rejectionReason(invalid)}`, true);
            return;
        }

        const known = new Set(selectedFiles.map(fileKey));

        incoming.forEach(file => {
            if (known.has(fileKey(file))) return;

            selectedFiles.push(file);
            documentStates.set(file, PENDING());
            known.add(fileKey(file));
        });

        syncFileInput();
        renderList();
        updateSelectionStatus();

        if (selectedFiles.length) {
            setStatus(`${selectedFiles.length} documento(s) pronto(s). Inicia a análise quando estiveres preparado.`);
        }
    }

    function replaceFile(file, replacement) {
        if (Reader.rejectionReason(replacement)) {
            setStatus("O ficheiro de substituição é inválido ou excede 25 MB.", true);
            return;
        }

        const position = selectedFiles.indexOf(file);
        if (position < 0) return;

        selectedFiles[position] = replacement;
        documentStates.delete(file);
        documentStates.set(replacement, PENDING());

        syncFileInput();
        renderList();
        updateSelectionStatus();
    }

    function removeFile(file) {
        selectedFiles = selectedFiles.filter(item => item !== file);
        documentStates.delete(file);

        syncFileInput();
        renderList();
        updateSelectionStatus();
    }

    function clear() {
        const input = $("aiDocumentFile");
        const button = $("aiExtractDocument");

        selectedFiles = [];
        documentStates.clear();

        if (input) input.value = "";
        if (button) button.disabled = true;

        renderList();
        updateSelectionStatus();
        setStatus("Documentos removidos da sessão.");
    }

    /* ------------------------------------------------------------
       INTERPRETAÇÃO POR TIPO

       Cada função interpreta o texto, emite o evento do tipo e
       espera que o módulo de contratos aplique os dados.
       Devolve o estado final do cartão:
       { status, label, error?, notes? }
       ------------------------------------------------------------ */

    const PROCESSED = { status: "success", label: "Processado — confirme os dados" };

    /** Emite e converte as respostas dos ouvintes no estado do cartão. */
    async function publish(eventName, detail, fileName) {
        const responses = await emit(eventName, detail);
        const failed = responses.find(response => response && response.ok === false);

        if (failed) {
            return { status: "review", label: "Lido — requer confirmação", error: `${fileName}: ${failed.message}` };
        }

        return {
            ...PROCESSED,
            notes: responses.map(response => response?.message).filter(Boolean)
        };
    }

    const HANDLERS = {
        [KINDS.CERTIFICATE]: (text, metadata) =>
            publish(NAMES.CERTIFICATE_EXTRACTED, {
                ...metadata,
                candidates: root.CTCertificateParser.parse(text)
            }, metadata.fileName),

        [KINDS.DUA]: (text, metadata, confidence) =>
            publish(NAMES.DUA_EXTRACTED, {
                ...metadata,
                vehicle: root.CTDuaParser.parse(text),
                confidence
            }, metadata.fileName),

        async [KINDS.VEHICLE_LIST](text, metadata) {
            let vehicles;

            try {
                vehicles = root.CTVehicleListParser.parse(text);
            } catch (error) {
                return {
                    status: "review",
                    label: "Listagem identificada, mas sem viaturas válidas",
                    error: `${metadata.fileName}: não foi possível importar a listagem: ${error.message}`
                };
            }

            return publish(NAMES.VEHICLE_LIST_EXTRACTED, { ...metadata, vehicles }, metadata.fileName);
        },

        async [KINDS.IBAN](text, metadata) {
            const result = root.CTIbanParser.extract(text);

            if (result.valid) {
                const outcome = await publish(NAMES.IBAN_EXTRACTED, { ...metadata, iban: result.iban }, metadata.fileName);

                return outcome.status === "success"
                    ? { ...outcome, label: "IBAN validado e preenchido — confirme os dados" }
                    : outcome;
            }

            return {
                status: "review",
                label: "IBAN por confirmar manualmente",
                error: result.found
                    ? `${metadata.fileName}: o IBAN encontrado não passou a validação (MOD 97); confirma-o manualmente`
                    : `${metadata.fileName}: comprovativo de IBAN identificado, mas não foi encontrado um IBAN português`
            };
        },

        async [KINDS.UNKNOWN](text, metadata) {
            return {
                status: "review",
                label: "Não foi possível identificar automaticamente",
                error: `${metadata.fileName}: tipo de documento não identificado`
            };
        }
    };

    /* ------------------------------------------------------------
       ANÁLISE DE UM DOCUMENTO
       ------------------------------------------------------------ */

    /**
     * Confiança OCR por campo do DUA (0–100), ou {} se não houve OCR.
     * PDF com recortes: zona A-B (matrícula) e zona D.3 (modelo).
     * Imagem ou PDF digitalizado sem recortes: confiança geral.
     */
    function duaConfidence(readResult, cropConfidence) {
        if (cropConfidence && Object.keys(cropConfidence).length) return cropConfidence;

        if (readResult.confidence !== null && readResult.confidence !== undefined) {
            return { matricula: readResult.confidence, modelo: readResult.confidence };
        }

        return {};
    }

    async function analyzeFile(file) {
        setState(file, { status: "processing", label: "A identificar documento" });

        const isPdf = Reader.isPdf(file);

        // Leitura: até 80% (PDF) ou 90% (restantes).
        const result = await Reader.read(file, phase(file, 0, isPdf ? 80 : 90));
        let text = String(result.text || "").trim();

        if (!text) throw new Error("Não foi encontrado texto.");

        let kind = root.CTDocumentClassifier.classify(text, file.name);
        let cropConfidence = null;

        // PDF não identificado ou DUA: tenta a leitura por zonas.
        if (isPdf && (kind === KINDS.DUA || kind === KINDS.UNKNOWN)) {
            try {
                setState(file, { ...stateOf(file), status: "processing", kind, label: "A melhorar a leitura do PDF" });
                setStatus(`A melhorar a leitura do documento: ${file.name}`);

                const cropped = await root.CTDuaOcr.readRegions(file, text, phase(file, 80, 95));

                if (cropped.text) text = cropped.text;
                cropConfidence = cropped.confidence;
                kind = root.CTDocumentClassifier.classify(text, file.name);
            } catch (cropError) {
                // Sem recortes, mantém-se a extração integral.
            }
        }

        const metadata = {
            fileName: file.name,
            mimeType: file.type || "",
            method: result.method,
            pages: result.pages,
            totalPages: result.totalPages,
            kind,
            extractedAt: new Date().toISOString()
        };

        setState(file, { ...stateOf(file), status: "processing", kind, label: "A extrair e validar dados" });
        setProgress(file, 96, "A extrair e validar dados");

        const outcome = await HANDLERS[kind](text, metadata, duaConfidence(result, cropConfidence));

        setState(file, { status: outcome.status, kind, label: outcome.label, progress: 100, progressLabel: outcome.label });

        return { kind, error: outcome.error, notes: outcome.notes || [] };
    }

    /* ------------------------------------------------------------
       ANÁLISE DE TODOS OS DOCUMENTOS
       ------------------------------------------------------------ */

    async function analyzeAll() {
        const button = $("aiExtractDocument");
        const input = $("aiDocumentFile");

        if (!selectedFiles.length || isExtracting) return;

        isExtracting = true;

        if (button) {
            button.disabled = true;
            button.textContent = "A analisar documentos…";
        }

        if (input) input.disabled = true;

        const counts = { [KINDS.CERTIFICATE]: 0, [KINDS.IBAN]: 0, [KINDS.DUA]: 0, [KINDS.VEHICLE_LIST]: 0, [KINDS.UNKNOWN]: 0 };
        const errors = [];
        const notes = [];

        try {
            for (let index = 0; index < selectedFiles.length; index++) {
                const file = selectedFiles[index];

                setStatus(`A analisar ${index + 1} de ${selectedFiles.length}: ${file.name}`);

                try {
                    const result = await analyzeFile(file);

                    counts[result.kind]++;
                    if (result.error) errors.push(result.error);
                    notes.push(...result.notes);

                } catch (error) {
                    console.error(`[Cartrack Document AI] Erro em ${file.name}:`, error);

                    errors.push(`${file.name}: ${error?.message || "erro de leitura"}`);
                    setState(file, { status: "error", label: "Erro de leitura", progress: 100, progressLabel: "Erro de leitura" });
                }
            }

            const summary = [
                `${selectedFiles.length} ficheiro(s) analisado(s)`,
                `${counts[KINDS.CERTIFICATE]} Certidão(ões)`,
                `${counts[KINDS.IBAN]} comprovativo(s) de IBAN`,
                `${counts[KINDS.DUA]} DUA`,
                `${counts[KINDS.VEHICLE_LIST]} listagem(ns) de viaturas`,
                `${counts[KINDS.UNKNOWN]} não identificado(s)`
            ].join(" · ");

            // Resumo final: contagens, avisos e o que foi aplicado ao contrato.
            setStatus(
                summary +
                (errors.length ? `\nAtenção: ${errors.join(" | ")}` : "") +
                (notes.length ? `\n${notes.join("\n")}` : ""),
                errors.length > 0
            );

        } finally {
            isExtracting = false;

            if (button) {
                button.disabled = !selectedFiles.length;
                button.textContent = "Voltar a analisar documentos";
            }

            if (input) input.disabled = false;

            renderList();
        }
    }

    /* ------------------------------------------------------------
       INICIALIZAÇÃO
       ------------------------------------------------------------ */

    function init() {
        const input = $("aiDocumentFile");
        const button = $("aiExtractDocument");
        const dropzone = input?.closest(".document-picker");

        if (!input) return;

        if (button) {
            button.disabled = true;
            button.addEventListener("click", analyzeAll);
        }

        input.addEventListener("change", () => addFiles(input.files));

        if (dropzone) {
            ["dragenter", "dragover"].forEach(type => dropzone.addEventListener(type, event => {
                event.preventDefault();
                dropzone.classList.add("is-dragover");
            }));

            ["dragleave", "drop"].forEach(type => dropzone.addEventListener(type, event => {
                event.preventDefault();
                dropzone.classList.remove("is-dragover");
            }));

            dropzone.addEventListener("drop", event => addFiles(event.dataTransfer?.files));
        }
    }

    root.CTDocumentAI = {
        init,
        /** Analisa os documentos da sessão (o mesmo que o botão). */
        analyze: analyzeAll,
        /** Remove todos os documentos da sessão. */
        clear
    };

})(globalThis);
