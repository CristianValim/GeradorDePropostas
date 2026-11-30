/* ============================================================
   CARTRACK — DOCUMENTOS / LEITURA DO DUA POR ZONAS (PDF)

   O DUA tem os campos em posições estáveis. Em vez de um OCR
   da página inteira, as duas páginas são renderizadas em alta
   resolução e são ampliadas as zonas dos campos A/B, D.1–D.3
   e R. As coordenadas são frações da página (independentes da
   resolução do PDF).

   Para afinar uma zona, alterar DUA_REGIONS.

   O texto devolvido mantém os recortes de cada página seguidos
   do OCR integral dessa página, para que dua-parser.js continue
   a encontrar A/B na página 1 e D.1/D.3/R na página 2.

   Depende de: CTDocumentReader (PDF.js), CTOcr
   Global exposto: CTDuaOcr
   ============================================================ */

(function (root) {
    "use strict";

    const Ocr = root.CTOcr;

    /*
     * Zonas por página.
     * confidenceFor: campo cuja confiança OCR é medida nesta zona
     * (usado para decidir se se mostra o aviso de confirmação).
     */
    const DUA_REGIONS = {
        1: [
            { key: "A-B", title: "Recorte A-B", label: "A-B / identificação", confidenceFor: "matricula",
              region: { x: 0.02, y: 0.14, width: 0.96, height: 0.38 } },
            { key: "A", title: "Recorte A isolado", label: "A / matrícula isolada",
              region: { x: 0.12, y: 0.25, width: 0.45, height: 0.11 } }
        ],
        2: [
            { key: "D", title: "Recorte D.1-D.3", label: "D.1-D.3 / características",
              region: { x: 0.02, y: 0.03, width: 0.96, height: 0.43 } },
            { key: "D.3", title: "Recorte D.3", label: "D.3 / modelo isolado", confidenceFor: "modelo",
              region: { x: 0.02, y: 0.145, width: 0.48, height: 0.095 } },
            { key: "R", title: "Recorte R", label: "R / cor isolada",
              region: { x: 0.30, y: 0.70, width: 0.48, height: 0.10 } }
        ]
    };

    const TOTAL_CROPS = DUA_REGIONS[1].length + DUA_REGIONS[2].length;

    // Parâmetros do Tesseract para os recortes do DUA.
    const CROP_PARAMETERS = {
        tessedit_pageseg_mode: "6", // bloco de texto
        tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-./ ",
        preserve_interword_spaces: "1"
    };

    async function recognizeCrop(worker, pageCanvas, zone) {
        const crop = Ocr.createCropCanvas(pageCanvas, zone.region);

        try {
            if (typeof worker.setParameters === "function") {
                try {
                    await worker.setParameters(CROP_PARAMETERS);
                } catch (parameterError) {
                    console.warn(
                        `[Cartrack DUA OCR] Não foi possível aplicar parâmetros ao recorte ${zone.label}:`,
                        parameterError
                    );
                }
            }

            return await Ocr.recognize(worker, crop);

        } finally {
            Ocr.releaseCanvas(crop);
        }
    }

    /** Separa o texto integral por página ("[Página N]"). */
    function splitPages(text) {
        const source = String(text || "");

        return {
            1: source.match(/\[Página\s+1\]([\s\S]*?)(?=\[Página\s+2\]|$)/i)?.[1]?.trim() || "",
            2: source.match(/\[Página\s+2\]([\s\S]*)$/i)?.[1]?.trim() || ""
        };
    }

    /**
     * Relê um PDF de DUA por zonas.
     *
     * Devolve { text, confidence: { matricula, modelo } }.
     * Se o PDF tiver menos de duas páginas, devolve o texto original.
     */
    async function readRegions(file, fallbackText = "", onProgress = () => {}) {
        let worker = null;

        try {
            return await root.CTDocumentReader.withPdf(file, async pdf => {
                if (Math.min(pdf.numPages, 2) < 2) {
                    console.warn("[Cartrack DUA OCR] O PDF tem menos de duas páginas; será mantido o OCR geral.");
                    return { text: fallbackText, confidence: {} };
                }

                onProgress({ percent: 0, label: "A melhorar a leitura do DUA através de recortes…" });
                worker = await Ocr.createWorker();

                const pageTexts = {};
                const confidence = {};
                let done = 0;

                for (const pageNumber of [1, 2]) {
                    const page = await pdf.getPage(pageNumber);
                    let pageCanvas = null;

                    try {
                        // Alta resolução, respeitando a rotação da página.
                        const base = page.getViewport({ scale: 1 });
                        const scale = Math.min(4.2, 4200 / Math.max(base.width, base.height));
                        const viewport = page.getViewport({ scale });

                        pageCanvas = document.createElement("canvas");
                        pageCanvas.width = Math.max(1, Math.ceil(viewport.width));
                        pageCanvas.height = Math.max(1, Math.ceil(viewport.height));

                        await page.render({
                            canvasContext: pageCanvas.getContext("2d", { willReadFrequently: true }),
                            viewport
                        }).promise;

                        const parts = [];

                        for (const zone of DUA_REGIONS[pageNumber]) {
                            onProgress({
                                percent: (done / TOTAL_CROPS) * 100,
                                label: `A ler a zona ${zone.key} do DUA…`
                            });

                            const result = await recognizeCrop(worker, pageCanvas, zone);
                            parts.push(`[${zone.title}]\n${result.text}`);

                            if (zone.confidenceFor && result.confidence !== null) {
                                confidence[zone.confidenceFor] = result.confidence;
                            }

                            done++;
                        }

                        pageTexts[pageNumber] = `[Página ${pageNumber}]\n` + parts.join("\n");

                    } finally {
                        Ocr.releaseCanvas(pageCanvas);
                        page.cleanup();
                    }
                }

                onProgress({ percent: 100, label: "Recortes do DUA concluídos" });

                const fallback = splitPages(fallbackText);

                return {
                    text: [1, 2]
                        .map(n => `${pageTexts[n]}\n[OCR integral página ${n}]\n${fallback[n]}`)
                        .join("\n\n")
                        .trim(),
                    confidence
                };
            });
        } finally {
            await Ocr.terminateWorker(worker, " dos recortes");
        }
    }

    root.CTDuaOcr = { DUA_REGIONS, readRegions };

})(globalThis);
