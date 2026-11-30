/* ============================================================
   CARTRACK — CORE / LEITURA DO CRM (crm-pt.karooooo.com)

   Lê os dados da ficha de lead aberta no separador ativo.
   Partilhado pelas propostas e pelos contratos; cada módulo
   decide que campos aproveita.

   Global exposto: CTCrm
   ============================================================ */

(function (root) {
    "use strict";

    const { sleep } = root.CTUtils;

    /** Extrai o ID do lead de um URL do CRM (ou null). */
    function leadIdOf(url) {
        const match = (url || "").match(
            /^https:\/\/crm-pt\.karooooo\.com\/lead\/([0-9a-f-]{36})/i
        );

        return match ? match[1] : null;
    }

    async function activeTab() {
        const [tab] = await chrome.tabs.query({
            active: true,
            lastFocusedWindow: true
        });

        return tab;
    }

    /* ------------------------------------------------------------
       pageReader() é injetada e executada DENTRO da página do CRM
       através de chrome.scripting.executeScript. Tem de ser
       autossuficiente: não pode usar nada definido fora dela.
       ------------------------------------------------------------ */
    function pageReader() {
        const clean = value => {
            value = (value || "").trim();
            return value === "-" ? "" : value;
        };

        // Obtém o conteúdo de um campo identificado pelo data-testid.
        const field = id => clean(
            document.querySelector(
                `[data-testid="${id}"] [data-testid="field-info"]`
            )?.innerText
        );

        // Procura o nome da empresa.
        const companyInput =
            document.querySelector('input[readonly][font-weight="bold"][font-size="25"]') ||
            document.querySelector('input[readonly][font-weight="bold"]');

        // Procura um valor associado a um ícone específico.
        function getValueFromIcon(iconSelector, regex) {
            const icons = document.querySelectorAll(iconSelector);

            for (const icon of icons) {
                let parent = icon;

                // Sobe na estrutura até encontrar o texto correspondente.
                for (let i = 0; i < 12 && parent; i++) {
                    const text = clean(parent.innerText || parent.textContent);
                    const match = text.match(regex);

                    if (match) {
                        return match[1] || match[0];
                    }

                    parent = parent.parentElement;
                }
            }

            return "";
        }

        // Normaliza o telefone para o formato português 999 999 999.
        function normalizePhone(value) {
            let digits = (value || "").replace(/\D/g, "");

            // Remove o indicativo internacional português.
            if (digits.startsWith("351") && digits.length === 12) {
                digits = digits.slice(3);
            }

            if (digits.length === 9) {
                return digits.replace(/(\d{3})(\d{3})(\d{3})/, "$1 $2 $3");
            }

            // Outros formatos: mantém o original para não perder informação.
            return value.trim();
        }

        const email = getValueFromIcon(
            'svg[data-icon="envelope"]',
            /([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/
        );

        const phone = getValueFromIcon(
            'svg[data-icon="phone-flip"]',
            /(?:Mobile|Telefone|Phone)?\s*[|:]?\s*(\+?[\d\s().-]{9,})/i
        );

        const vehicleCount = parseInt(field("market_potential"), 10);

        return {
            company: clean(companyInput?.value),
            nif: field("registration_number"),
            contact: clean(document.querySelector('[data-testid="contact-name"]')?.innerText),
            email: clean(email),
            phone: phone ? normalizePhone(phone) : "",
            vehicleCount: Number.isFinite(vehicleCount) && vehicleCount > 0
                ? String(vehicleCount)
                : ""
        };
    }

    /**
     * Lê o lead do separador ativo.
     *
     * Devolve { id, data }:
     *   id   = null quando o separador ativo não é uma ficha de lead;
     *   data = null quando a página ainda não tem o nome da empresa.
     *
     * retries: novas tentativas (a página do CRM carrega de forma assíncrona).
     * rethrow: propaga erros de injeção em vez de os tratar como "sem dados".
     */
    async function readActiveLead({ retries = 0, retryDelay = 700, rethrow = false } = {}) {
        const tab = await activeTab();
        const id = leadIdOf(tab?.url);

        if (!id) return { id: null, data: null };

        let data = null;

        for (let attempt = 0; attempt <= retries; attempt++) {
            try {
                [{ result: data }] = await chrome.scripting.executeScript({
                    target: { tabId: tab.id },
                    func: pageReader
                });
            } catch (error) {
                if (rethrow) throw error;
                console.error("Erro ao ler o CRM:", error);
                data = null;
            }

            if (data?.company) break;

            if (attempt < retries) await sleep(retryDelay);
        }

        return { id, data: data?.company ? data : null };
    }

    /** Leitura rápida do ID do lead ativo (sem injetar scripts). */
    async function activeLeadId() {
        const tab = await activeTab();
        return leadIdOf(tab?.url);
    }

    /** Executa o callback quando o utilizador muda de separador ou de página. */
    function onTabChange(callback) {
        chrome.tabs.onActivated.addListener(callback);

        chrome.tabs.onUpdated.addListener((tabId, info) => {
            if (info.url || info.status === "complete") callback();
        });
    }

    root.CTCrm = {
        leadIdOf,
        readActiveLead,
        activeLeadId,
        onTabChange
    };

})(globalThis);
