/* ============================================================
   CARTRACK — CONTRATOS / VIATURAS

   Lista de viaturas do contrato:
   - criação, edição, remoção e desenho dos cartões;
   - aplicação dos dados de um DUA (nova viatura, atualização
     pela matrícula ou viatura provisória sem matrícula);
   - importação de listagens (atualiza pela matrícula);
   - avisos de confirmação (contract-validation.js).

   Formato guardado em contractData.vehicles[]:
   { id, matricula, marca, modelo, ano, cor, duaReview,
     ocrConfidence?: { matricula?, modelo? } }

   Depende de: CTUtils, CTFormat, CTValidators, CTContractValidation
   Global exposto: CTContractVehicles
   ============================================================ */

(function (root) {
    "use strict";

    const { $, createId, transformInputValue } = root.CTUtils;
    const { toUpperText, toUpperLive, compactPlate, normalizeVehicleColor } = root.CTFormat;
    const Validation = root.CTContractValidation;

    const DATA_FIELDS = ["matricula", "marca", "modelo", "ano", "cor"];

    const FIELD_DEFINITIONS = [
        ["matricula", "Matrícula", "Ex.: 12-AB-34"],
        ["marca", "Marca", "Ex.: Renault"],
        ["modelo", "Modelo", "Ex.: Clio"],
        ["ano", "Ano", "Ex.: 2022"],
        ["cor", "Cor", "Ex.: Branco"]
    ];

    let vehicles = [];
    let onChange = () => {};

    /* ------------------------------------------------------------
       DADOS
       ------------------------------------------------------------ */

    const fieldValue = (field, value) =>
        field === "cor" ? toUpperText(normalizeVehicleColor(value)) : toUpperText(value);

    function createEmpty() {
        return {
            id: createId("vehicle"),
            matricula: "",
            marca: "",
            modelo: "",
            ano: "",
            cor: "",
            duaReview: false
        };
    }

    /** Só guarda confianças numéricas dos campos com aviso. */
    function cleanConfidence(confidence) {
        const result = {};

        Validation.WARNING_FIELDS.forEach(field => {
            const value = Number(confidence?.[field]);
            if (confidence && confidence[field] !== null && confidence[field] !== undefined && Number.isFinite(value)) {
                result[field] = Math.round(value);
            }
        });

        return Object.keys(result).length ? result : undefined;
    }

    /** Converte viaturas guardadas (incluindo versões antigas). */
    function load(list) {
        vehicles = Array.isArray(list)
            ? list.map(vehicle => ({
                id: vehicle.id || createId("vehicle"),
                matricula: toUpperText(vehicle.matricula),
                marca: toUpperText(vehicle.marca),
                modelo: toUpperText(vehicle.modelo),
                ano: toUpperText(vehicle.ano),
                cor: toUpperText(normalizeVehicleColor(vehicle.cor || "")),
                duaReview: Boolean(vehicle.duaReview),
                ocrConfidence: cleanConfidence(vehicle.ocrConfidence)
            }))
            : [];

        render();
    }

    /** Lista pronta a guardar. */
    function serialize() {
        return vehicles.map(vehicle => {
            const data = {
                id: vehicle.id,
                matricula: toUpperText(vehicle.matricula),
                marca: toUpperText(vehicle.marca),
                modelo: toUpperText(vehicle.modelo),
                ano: toUpperText(vehicle.ano),
                cor: toUpperText(vehicle.cor),
                duaReview: Boolean(vehicle.duaReview)
            };

            if (vehicle.ocrConfidence) data.ocrConfidence = { ...vehicle.ocrConfidence };

            return data;
        });
    }

    const findByPlate = plate =>
        vehicles.find(item => compactPlate(item.matricula) === compactPlate(plate));

    function updateField(vehicleId, field, value) {
        const vehicle = vehicles.find(item => item.id === vehicleId);
        if (!vehicle) return null;

        vehicle[field] = fieldValue(field, value);

        if (field === "matricula" && root.CTValidators.isValidPortuguesePlate(value)) {
            vehicle.duaReview = false;
        }

        onChange();
        return vehicle;
    }

    /** O utilizador confirmou o campo manualmente: deixa de haver aviso de OCR. */
    function confirmField(vehicle, field) {
        if (!vehicle.ocrConfidence?.[field]) return;

        delete vehicle.ocrConfidence[field];
        if (!Object.keys(vehicle.ocrConfidence).length) delete vehicle.ocrConfidence;

        onChange();
    }

    function add() {
        vehicles.push(createEmpty());
        render();
        onChange();
    }

    function remove(vehicleId) {
        vehicles = vehicles.filter(item => item.id !== vehicleId);
        render();
        onChange();
    }

    function clearAll() {
        vehicles = [];
        render();
    }

    /* ------------------------------------------------------------
       IMPORTAÇÃO DE DOCUMENTOS
       ------------------------------------------------------------ */

    /**
     * Aplica os campos de um DUA.
     * Com matrícula válida: atualiza a viatura com essa matrícula ou cria uma nova.
     * Sem matrícula: reutiliza/cria uma viatura provisória (duaReview).
     *
     * Devolve { created, applied, hasValidPlate, plate }.
     */
    function applyDua(candidate, confidence) {
        const hasValidPlate = Boolean(candidate.matricula);

        let vehicle = hasValidPlate
            ? findByPlate(candidate.matricula)
            : vehicles.find(item => item.duaReview === true && !item.matricula);

        let created = false;

        if (!vehicle) {
            vehicle = createEmpty();
            vehicles.push(vehicle);
            created = true;
        }

        vehicle.matricula = hasValidPlate ? candidate.matricula : "";
        vehicle.duaReview = !hasValidPlate;

        let applied = 0;

        for (const field of ["marca", "modelo", "ano", "cor"]) {
            const value = field === "cor" ? normalizeVehicleColor(candidate[field]) : candidate[field];

            if (!value) continue;

            vehicle[field] = toUpperText(value);
            applied++;
        }

        vehicle.ocrConfidence = cleanConfidence(confidence);

        render();

        return { created, applied, hasValidPlate, plate: candidate.matricula };
    }

    /**
     * Aplica uma listagem: os dados da listagem passam a ser a
     * referência dos campos que traz. Limpa a confiança OCR.
     * Devolve { created, updated }.
     */
    function applyList(list) {
        let created = 0;
        let updated = 0;

        for (const candidate of list) {
            let vehicle = findByPlate(candidate.matricula);

            if (vehicle) {
                updated++;
            } else {
                vehicle = createEmpty();
                vehicles.push(vehicle);
                created++;
            }

            DATA_FIELDS.forEach(field => {
                if (candidate[field]) vehicle[field] = fieldValue(field, candidate[field]);
            });

            vehicle.duaReview = false;
            delete vehicle.ocrConfidence;
        }

        render();

        return { created, updated };
    }

    /* ------------------------------------------------------------
       DESENHO
       ------------------------------------------------------------ */

    function refreshWarning(warning, vehicle, field) {
        if (!warning) return;

        const message = Validation.warningFor(vehicle, field);
        warning.textContent = message;
        warning.hidden = !message;
    }

    function createField(vehicle, [field, labelText, placeholder]) {
        const label = document.createElement("label");
        label.textContent = labelText;

        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = placeholder;
        input.autocomplete = "off";
        input.value = field === "cor"
            ? toUpperText(normalizeVehicleColor(vehicle[field]))
            : toUpperText(vehicle[field] || "");

        label.appendChild(input);

        let warning = null;

        if (Validation.WARNING_FIELDS.includes(field)) {
            warning = document.createElement("small");
            warning.className = "vehicle-field-warning";
            warning.setAttribute("role", "status");
            label.appendChild(warning);
            refreshWarning(warning, vehicle, field);
        }

        input.addEventListener("input", () => {
            transformInputValue(input, toUpperLive);
            updateField(vehicle.id, field, input.value);
            refreshWarning(warning, vehicle, field);
        });

        input.addEventListener("change", () => {
            if (field === "cor") {
                input.value = normalizeVehicleColor(input.value);
                updateField(vehicle.id, field, input.value);
            }

            confirmField(vehicle, field);
            refreshWarning(warning, vehicle, field);
        });

        return label;
    }

    function render() {
        const host = $("contractVehicles");
        if (!host) return;

        host.replaceChildren();

        if (!vehicles.length) {
            const empty = document.createElement("p");
            empty.className = "empty-message";
            empty.textContent = "Ainda não existem viaturas adicionadas.";
            host.appendChild(empty);
            return;
        }

        vehicles.forEach((vehicle, index) => {
            const card = document.createElement("div");
            card.className = "vehicle-card";

            const header = document.createElement("div");
            header.className = "vehicle-header";

            const title = document.createElement("h3");
            title.textContent = `Viatura ${index + 1}`;
            header.append(title);
            card.appendChild(header);

            FIELD_DEFINITIONS.forEach(definition => card.appendChild(createField(vehicle, definition)));

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.className = "vehicle-remove";
            removeButton.textContent = "Remover viatura";
            removeButton.addEventListener("click", () => remove(vehicle.id));
            card.appendChild(removeButton);

            host.appendChild(card);
        });
    }

    root.CTContractVehicles = {
        /** onChange: chamado após alterações feitas pelo utilizador (grava). */
        configure: options => { onChange = options.onChange || onChange; },
        load,
        serialize,
        add,
        clearAll,
        applyDua,
        applyList
    };

})(globalThis);
