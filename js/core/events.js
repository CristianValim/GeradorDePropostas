/* ============================================================
   CARTRACK — CORE / EVENTOS ENTRE MÓDULOS

   Os módulos não se chamam diretamente quando a comunicação
   é "um módulo produz dados, outro consome". O módulo de
   documentos emite eventos; o de contratos escuta-os.
   Assim, documentos/ não depende de contracts/ (sem ciclos).

   Os nomes dos eventos foram mantidos da versão anterior.

   Global exposto: CTEvents
   ============================================================ */

(function (root) {
    "use strict";

    const NAMES = Object.freeze({
        // detail: { fileName, kind, method, ..., candidates }
        CERTIFICATE_EXTRACTED: "ct:document-extracted",

        // detail: { fileName, ..., vehicle: {matricula, marca, modelo, ano, cor}, confidence }
        DUA_EXTRACTED: "ct:dua-extracted",

        // detail: { fileName, ..., vehicles: [...] }
        VEHICLE_LIST_EXTRACTED: "ct:vehicle-list-extracted",

        // detail: { fileName, ..., iban }
        IBAN_EXTRACTED: "ct:iban-extracted"
    });

    /**
     * Emite o evento e espera pelo trabalho dos ouvintes.
     *
     * Um ouvinte assíncrono regista a sua promessa com
     * event.detail.waitUntil(promise). emit() resolve com a lista
     * dos valores dessas promessas (ou { ok: false, message } se
     * alguma falhar). Assim, quem emite sabe quando os dados foram
     * aplicados e pode mostrar um resumo final fiável.
     */
    async function emit(name, detail = {}) {
        const pending = [];

        root.dispatchEvent(new CustomEvent(name, {
            detail: { ...detail, waitUntil: promise => pending.push(promise) }
        }));

        const settled = await Promise.allSettled(pending);

        return settled.map(result => result.status === "fulfilled"
            ? result.value
            : { ok: false, message: result.reason?.message || String(result.reason) });
    }

    function on(name, handler) {
        root.addEventListener(name, handler);
    }

    root.CTEvents = { NAMES, emit, on };

})(globalThis);
