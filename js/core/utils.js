/* ============================================================
   CARTRACK — CORE / UTILITÁRIOS

   Funções genéricas, sem regras de negócio, partilhadas por
   todos os módulos: acesso ao DOM, datas, identificadores,
   recursos da extensão e descarga de ficheiros.

   Global exposto: CTUtils
   ============================================================ */

(function (root) {
    "use strict";

    /** Obtém um elemento pelo ID. */
    const $ = id => document.getElementById(id);

    /** Data de hoje no formato dd/mm/aaaa. */
    function today() {
        const date = new Date();

        return [
            String(date.getDate()).padStart(2, "0"),
            String(date.getMonth() + 1).padStart(2, "0"),
            date.getFullYear()
        ].join("/");
    }

    /** Pausa assíncrona. */
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    /** Remove acentos (NFD + marcas diacríticas). */
    const stripAccents = value =>
        String(value ?? "")
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "");

    /** Identificador único local, por exemplo vehicle_1717..._k3j2h1a. */
    const createId = prefix =>
        `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

    /** Lê um ficheiro empacotado na extensão como ArrayBuffer. */
    const fetchAsset = path =>
        fetch(chrome.runtime.getURL(path)).then(response => response.arrayBuffer());

    /**
     * Aplica uma transformação ao valor de um input sem mover o cursor
     * (usado nos campos que são convertidos para maiúsculas enquanto se escreve).
     */
    function transformInputValue(input, transform) {
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const next = transform(input.value);

        if (input.value !== next) {
            input.value = next;
            try { input.setSelectionRange(start, end); } catch (_) { /* inputs sem seleção */ }
        }
    }

    /** Descarrega um Blob com o nome indicado. */
    function downloadBlob(blob, fileName) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = fileName;
        link.click();

        setTimeout(() => URL.revokeObjectURL(url), 30000);
    }

    /** Remove caracteres inválidos em nomes de ficheiros. */
    const safeFileName = value => String(value || "").replace(/[\\/:*?"<>|]/g, "_");

    root.CTUtils = {
        $,
        today,
        sleep,
        stripAccents,
        createId,
        fetchAsset,
        transformInputValue,
        downloadBlob,
        safeFileName
    };

})(globalThis);
