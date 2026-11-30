/* ============================================================
   CARTRACK — DEFINIÇÕES / ASSINATURA DO UTILIZADOR

   - Configuração inicial (nome e telemóvel) no primeiro uso.
   - Edição da assinatura na vista "Config.".
   - O e-mail é gerado automaticamente: primeiro.ultimo@cartrack.com

   Dados em chrome.storage.local -> userProfile
   { name, phone, email, configured }

   Global exposto: CTSettings
   ============================================================ */

(function (root) {
    "use strict";

    const { $, stripAccents } = root.CTUtils;
    const { KEYS } = root.CTStorage;

    // As mensagens da assinatura aparecem na linha de estado do painel.
    const setStatus = message => {
        const status = $("status");
        if (status) status.textContent = message;
    };

    /** primeiro.ultimo@cartrack.com, sem acentos nem símbolos. */
    function generateEmail(name) {
        const parts = name.trim().split(/\s+/);

        const normalize = value => stripAccents(value)
            .toLowerCase()
            .replace(/[^a-z0-9-]/g, "");

        const first = normalize(parts[0]);
        const last = normalize(parts[parts.length - 1]);

        return `${first}.${last}@cartrack.com`;
    }

    const buildProfile = (name, phone) => ({
        name,
        phone,
        email: generateEmail(name),
        configured: true
    });

    const getProfile = () => root.CTStorage.getValue(KEYS.USER_PROFILE);

    /** Pede nome e telemóvel; devolve false se o utilizador cancelar. */
    async function promptProfileSetup() {
        let name = "";
        let phone = "";

        while (!name.trim()) {
            name = prompt("Configuração inicial\n\nIntroduza o seu nome completo:");
            if (name === null) return false;
        }

        while (!phone.trim()) {
            phone = prompt("Introduza o seu número de telemóvel:");
            if (phone === null) return false;
        }

        await root.CTStorage.set({
            [KEYS.USER_PROFILE]: buildProfile(name.trim(), phone.trim())
        });

        return true;
    }

    /** Garante que a assinatura está configurada antes de usar a extensão. */
    async function ensureProfile() {
        const profile = await getProfile();
        return profile?.configured ? true : promptProfileSetup();
    }

    /** Preenche o formulário de edição com a assinatura guardada. */
    async function loadForm() {
        const profile = await getProfile();
        if (!profile) return;

        $("profileName").value = profile.name || "";
        $("profilePhone").value = profile.phone || "";
    }

    async function saveForm() {
        const name = $("profileName").value.trim();
        const phone = $("profilePhone").value.trim();

        if (!name) {
            setStatus("Introduza o nome completo.");
            return false;
        }

        if (!phone) {
            setStatus("Introduza o número de telemóvel.");
            return false;
        }

        await root.CTStorage.set({ [KEYS.USER_PROFILE]: buildProfile(name, phone) });
        setStatus("Assinatura atualizada.");

        return true;
    }

    function init() {
        $("saveProfile")?.addEventListener("click", async () => {
            if (await saveForm()) {
                root.CTNavigation.go("dashboard");
            }
        });

        root.CTNavigation.onEnter("settings", loadForm);
    }

    root.CTSettings = {
        init,
        ensureProfile,
        loadForm,
        getProfile
    };

})(globalThis);
