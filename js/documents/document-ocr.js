/* ============================================================
   CARTRACK — DOCUMENTOS / OCR LOCAL (Tesseract.js)

   - Criação do worker Tesseract com recursos da própria
     extensão (lib/tesseract/), sem CDN nem serviços externos.
   - Pré-processamento de imagem (escala de cinzentos e
     contraste) e recortes ampliados.
   - Reconhecimento de imagens com confiança (0–100).

   Estrutura esperada em lib/tesseract/:
     tesseract.min.js, worker.min.js,
     core/tesseract-core*.wasm.js, lang/por|eng.traineddata

   Depende de: Tesseract (lib/tesseract/tesseract.min.js)
   Global exposto: CTOcr
   ============================================================ */

(function (root) {
    "use strict";

    const TESSERACT_BASE_PATH = "lib/tesseract/";
    const MAX_FILE_SIZE = 25 * 1024 * 1024;
    const MAX_CANVAS_SIDE = 3200;

    /* ------------------------------------------------------------
       PRÉ-PROCESSAMENTO DE IMAGEM (Canvas nativo)
       ------------------------------------------------------------ */

    /** Converte para escala de cinzentos e aumenta o contraste. */
    function preprocessCanvas(canvas) {
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) return canvas;

        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = image.data;
        const contrast = 1.28;
        const brightness = 4;

        for (let i = 0; i < pixels.length; i += 4) {
            const gray = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
            const adjusted = Math.max(0, Math.min(255, (gray - 128) * contrast + 128 + brightness));

            pixels[i] = adjusted;
            pixels[i + 1] = adjusted;
            pixels[i + 2] = adjusted;
        }

        context.putImageData(image, 0, 0);
        return canvas;
    }

    /** Canvas com o maior lado limitado a maxSide. */
    function createCanvas(width, height, maxSide = MAX_CANVAS_SIDE) {
        const scale = Math.min(1, maxSide / Math.max(width, height));
        const canvas = document.createElement("canvas");

        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));

        return canvas;
    }

    /**
     * Recorte ampliado (até 2,2×) de uma zona proporcional da página.
     * region = { x, y, width, height } em frações (0–1).
     */
    function createCropCanvas(sourceCanvas, region, maxSide = 5000) {
        const sx = Math.max(0, Math.floor(sourceCanvas.width * region.x));
        const sy = Math.max(0, Math.floor(sourceCanvas.height * region.y));
        const sw = Math.max(1, Math.min(sourceCanvas.width - sx, Math.floor(sourceCanvas.width * region.width)));
        const sh = Math.max(1, Math.min(sourceCanvas.height - sy, Math.floor(sourceCanvas.height * region.height)));

        const scale = Math.min(2.2, maxSide / Math.max(sw, sh));
        const crop = document.createElement("canvas");

        crop.width = Math.max(1, Math.round(sw * scale));
        crop.height = Math.max(1, Math.round(sh * scale));

        const context = crop.getContext("2d", { willReadFrequently: true });
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, crop.width, crop.height);

        preprocessCanvas(crop);
        return crop;
    }

    /** Liberta a memória de um canvas. */
    function releaseCanvas(canvas) {
        if (!canvas) return;
        canvas.width = 0;
        canvas.height = 0;
    }

    /* ------------------------------------------------------------
       WORKER TESSERACT
       ------------------------------------------------------------ */

    /**
     * onProgress recebe as mensagens do Tesseract:
     * { status: "loading tesseract core" | "loading language model" |
     *           "recognizing text" | ..., progress: 0–1 }
     */
    async function createWorker(onProgress = null) {
        if (!root.Tesseract?.createWorker) {
            throw new Error(
                "Tesseract.js não está carregado. " +
                "Verifica se o script tesseract.min.js está incluído no HTML."
            );
        }

        const basePath = chrome.runtime.getURL(TESSERACT_BASE_PATH);

        try {
            return await root.Tesseract.createWorker("por+eng", 1, {
                workerPath: basePath + "worker.min.js",
                corePath: basePath + "core",
                langPath: basePath + "lang",
                gzip: false,          // os ficheiros de idioma não estão comprimidos
                workerBlobURL: false, // sem Blob URLs (CSP da extensão)
                logger: message => {
                    if (typeof onProgress === "function") onProgress(message);
                }
            });
        } catch (error) {
            console.error("[Cartrack OCR] Erro ao criar o worker:", error);

            throw new Error(
                "Não foi possível iniciar o OCR local. " +
                "Verifica os ficheiros do Tesseract, do core e dos idiomas. " +
                (error?.message || "")
            );
        }
    }

    async function terminateWorker(worker, context = "") {
        if (!worker || typeof worker.terminate !== "function") return;

        try {
            await worker.terminate();
        } catch (error) {
            console.warn(`[Cartrack OCR] Não foi possível encerrar o worker${context}:`, error);
        }
    }

    /** Reconhece uma imagem/canvas. Devolve { text, confidence }. */
    async function recognize(worker, source) {
        const result = await worker.recognize(source);

        return {
            text: String(result?.data?.text || "").trim(),
            confidence: Number.isFinite(result?.data?.confidence) ? result.data.confidence : null
        };
    }

    /* ------------------------------------------------------------
       RECONHECIMENTO DE UM FICHEIRO DE IMAGEM
       ------------------------------------------------------------ */

    const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "webp", "tif", "tiff", "bmp"];

    function isImageFile(file) {
        if (!file) return false;

        const name = String(file.name || "").toLowerCase();
        const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : "";

        return String(file.type || "").toLowerCase().startsWith("image/") ||
            IMAGE_EXTENSIONS.includes(extension);
    }

    /**
     * Reconhece o texto de uma fotografia/imagem.
     * Devolve { text, confidence }.
     */
    async function recognizeImageFile(file, onProgress = null) {
        if (!file || !isImageFile(file)) throw new Error("Seleciona uma imagem válida.");
        if (file.size === 0) throw new Error("A imagem selecionada está vazia.");
        if (file.size > MAX_FILE_SIZE) throw new Error("A imagem excede o limite de 25 MB.");

        onProgress?.({ status: "preparing", progress: 0 });

        let worker = null;

        try {
            worker = await createWorker(onProgress);

            onProgress?.({ status: "recognizing text", progress: 0 });

            let source = file;
            let bitmap = null;
            let canvas = null;

            try {
                if (typeof createImageBitmap === "function") {
                    bitmap = await createImageBitmap(file);
                    canvas = createCanvas(bitmap.width, bitmap.height);
                    canvas.getContext("2d", { willReadFrequently: true })
                        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                    preprocessCanvas(canvas);
                    source = canvas;
                }
            } catch (imageError) {
                console.warn(
                    "[Cartrack OCR] Não foi possível pré-processar a imagem; será usada a imagem original.",
                    imageError
                );
                source = file;
            }

            const result = await recognize(worker, source);

            releaseCanvas(canvas);
            bitmap?.close?.();

            if (!result.text) {
                throw new Error(
                    "Não foi possível reconhecer texto na imagem. " +
                    "Tenta utilizar uma fotografia mais nítida e com boa iluminação."
                );
            }

            return result;

        } catch (error) {
            console.error("[Cartrack OCR] Erro no reconhecimento:", error);
            throw error;

        } finally {
            await terminateWorker(worker);
        }
    }

    root.CTOcr = {
        MAX_FILE_SIZE,
        isImageFile,
        preprocessCanvas,
        createCanvas,
        createCropCanvas,
        releaseCanvas,
        createWorker,
        terminateWorker,
        recognize,
        recognizeImageFile
    };

})(globalThis);
