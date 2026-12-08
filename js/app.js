(function () {
  "use strict";

  const KEYS = {
    selectedLists: "selectedLists",
    eventData: "sosialisasi.eventData",
    columns: "sosialisasi.columns",
    draft: "sosialisasi.employeeDraft",
  };

  const VALID_LISTS = ["hadir", "souvenir", "uang_saku"];
  const SESSION_KEYS = ["role", "user", "pegawai", "isLoggedIn"];

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function syncDraft(patch) {
    try {
      const current = readJson(KEYS.draft, {});
      const base = current && typeof current === "object" && !Array.isArray(current) ? current : {};
      writeJson(KEYS.draft, { ...base, ...patch });
    } catch (_) {}
  }

  function getSelectedLists() {
    const direct = readJson(KEYS.selectedLists, null);
    if (Array.isArray(direct)) {
      return [...new Set(direct.filter((item) => VALID_LISTS.includes(item)))];
    }
    const draft = readJson(KEYS.draft, {});
    if (Array.isArray(draft?.selectedLists)) {
      return [...new Set(draft.selectedLists.filter((item) => VALID_LISTS.includes(item)))];
    }
    return [];
  }

  function saveSelectedLists(lists) {
    const clean = Array.isArray(lists)
      ? [...new Set(lists.filter((item) => VALID_LISTS.includes(item)))]
      : [];
    writeJson(KEYS.selectedLists, clean);
    syncDraft({ selectedLists: clean });
    return clean;
  }

  function getEventData() {
    const empty = { name: "", date: "", time: "", location: "", allowanceAmount: "" };
    const direct = readJson(KEYS.eventData, null);
    const draft = readJson(KEYS.draft, {});
    const fromDraft = draft?.event && typeof draft.event === "object" ? draft.event : {};
    return {
      ...empty,
      ...fromDraft,
      ...(direct && typeof direct === "object" ? direct : {}),
    };
  }

  function saveEventData(eventData) {
    const clean = {
      name: String(eventData?.name || "").trim(),
      date: String(eventData?.date || "").trim(),
      time: String(eventData?.time || "").trim(),
      location: String(eventData?.location || "").trim(),
      allowanceAmount: eventData?.allowanceAmount !== undefined && eventData?.allowanceAmount !== null
        ? String(eventData.allowanceAmount).trim()
        : "",
    };
    writeJson(KEYS.eventData, clean);
    syncDraft({ event: clean });
    return clean;
  }

  function getColumns() {
    const empty = { hadir: [], souvenir: [], uang_saku: [] };
    const direct = readJson(KEYS.columns, null);
    if (direct && typeof direct === "object" && !Array.isArray(direct)) {
      return { ...empty, ...direct };
    }
    const draft = readJson(KEYS.draft, {});
    if (draft?.columns && typeof draft.columns === "object" && !Array.isArray(draft.columns)) {
      return { ...empty, ...draft.columns };
    }
    return empty;
  }

  function saveColumns(columns) {
    const clean = columns && typeof columns === "object" && !Array.isArray(columns)
      ? columns
      : { hadir: [], souvenir: [], uang_saku: [] };
    writeJson(KEYS.columns, clean);
    return clean;
  }

  function formatDate(dateValue) {
    if (!dateValue) return "";
    const date = new Date(`${dateValue}T00:00:00`);
    if (Number.isNaN(date.getTime())) return String(dateValue);
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  }

  function validateRequiredFields(fieldMap) {
    let isValid = true;
    let firstInvalidInput = null;

    Object.entries(fieldMap || {}).forEach(([selector, message]) => {
      const input = document.querySelector(selector);
      if (!input) return;

      const value = String(input.value || "").trim();
      const invalid = value.length === 0;
      input.setAttribute("aria-invalid", String(invalid));

      const errorEl = input.id ? document.querySelector(`#${input.id}-error`) : null;
      if (errorEl) {
        errorEl.textContent = invalid ? message : "";
        errorEl.hidden = !invalid;
      }

      if (invalid) {
        isValid = false;
        if (!firstInvalidInput) firstInvalidInput = input;
      }
    });

    if (firstInvalidInput) {
      firstInvalidInput.focus();
    }
    return isValid;
  }

  window.SosialisasiApp = {
    getSelectedLists,
    saveSelectedLists,
    getEventData,
    saveEventData,
    getColumns,
    saveColumns,
    formatDate,
    validateRequiredFields,
  };

  // --- Penguat Sesi Login (Mendukung Tab Pegawai & Peserta Bersamaan) ---
  function isPesertaRoute() {
    const path = window.location.pathname.toLowerCase();
    return path.includes("/peserta/") || path.includes("peserta");
  }

  function syncSessionStorage() {
    try {
      if (isPesertaRoute()) return;

      SESSION_KEYS.forEach((key) => {
        const localVal = localStorage.getItem(key);
        const sessionVal = sessionStorage.getItem(key);

        if (localVal && !sessionVal && localVal !== "peserta") {
          sessionStorage.setItem(key, localVal);
        } else if (sessionVal && !localVal && sessionVal !== "peserta") {
          localStorage.setItem(key, sessionVal);
        }
      });
    } catch (_) {}
  }

  syncSessionStorage();

  window.addEventListener("storage", (event) => {
    if (!event.key || !SESSION_KEYS.includes(event.key)) return;
    try {
      if (isPesertaRoute()) return;
      if (event.key === "role" && event.newValue === "peserta") return;

      if (event.newValue) {
        sessionStorage.setItem(event.key, event.newValue);
      }
    } catch (_) {}
  });
})();