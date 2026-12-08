(function () {
  "use strict";

  const LISTS = {
    hadir: { label: "Daftar Hadir", className: "hadir" },
    souvenir: { label: "Suvenir", className: "souvenir" },
    uang_saku: { label: "Uang Saku", className: "uang_saku" },
  };
  const SIGNATURE_LABELS = ["tanda_tangan", "tanda_tangan_daftar_hadir", "tanda_tangan_suvenir", "tanda_tangan_uang_saku"];
  const HIDE_PRINT_UANG_SAKU_KEYS = new Set(["nama_bank", "nomor_rekening", "nama_rekening"]);
  const content = document.querySelector("#results-content");
  const unavailable = document.querySelector("#results-unavailable");
  const tabs = document.querySelector("#list-tabs");
  const tableHead = document.querySelector("#results-table-head");
  const tableBody = document.querySelector("#results-table-body");
  const tableColumns = document.querySelector("#results-table-columns");
  const count = document.querySelector("#participant-count");
  const search = document.querySelector("#participant-search");
  const ktpDialog = document.querySelector("#ktp-dialog");
  const ktpImage = document.querySelector("#ktp-dialog-image");
  const downloadKtpButton = document.querySelector("#download-ktp-button");
  const issuedDate = document.querySelector("#issued-date");
  const activeListTitle = document.querySelector("#active-list-title");
  const statusButton = document.querySelector("#activity-status-button");
  const statusDialog = document.querySelector("#activity-status-dialog");
  const statusNotice = document.querySelector("#activity-status-notice");

  let pendingStatus = "";
  let statusNoticeTimer;
  let activity;
  let activityParticipants = [];
  let activeList = "";
  let columns = [];
  let sortKey = "";
  let sortDirection = 1;
  let currentKtpSrc = "";
  let currentKtpFilename = "KTP_Peserta.jpg";
  let isPrinting = false;
  let lastDataFingerprint = "";
  let pollTimer = null;

  function getStoredRole() {
    const role = localStorage.getItem("role") || sessionStorage.getItem("role");
    if (role) {
      try {
        localStorage.setItem("role", role);
        sessionStorage.setItem("role", role);
      } catch (_) {}
    }
    return role;
  }

  function slugify(value) {
    return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("id").trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  }

  function formatDate(value, withWeekday = false) {
    if (!value) return "—";
    const date = new Date(`${value}T00:00:00`);
    return Number.isNaN(date.getTime())
      ? String(value)
      : new Intl.DateTimeFormat("id-ID", {
        ...(withWeekday ? { weekday: "long" } : {}),
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(date);
  }

  function formatRupiah(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || value === "" || value === null) return String(value ?? "");
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(num);
  }

  function getColumnInfo(column) {
    const label = typeof column === "string"
      ? column.trim()
      : String(column?.label || column?.name || "").trim();
    const slug = slugify(label);
    if (!label || slug === "no") return null;
    const signature = SIGNATURE_LABELS.includes(slug);
    if (signature) return { key: activeList, label: "TTD", signature: true };

    const aliases = {
      nama_lengkap: "nama",
      nama_peserta: "nama",
      nomor_whatsapp: "whatsapp",
      no_whatsapp: "whatsapp",
      no_wa: "whatsapp",
      nomor_wa: "whatsapp",
      wa: "whatsapp",
      rekening: "nomor_rekening",
      no_rekening: "nomor_rekening",
      nama_pemilik_rekening: "nama_rekening",
      nominal: "nominal_uang_saku",
      uang_saku: "nominal_uang_saku",
    };
    const key = aliases[slug] || slug;
    return {
      key: String((typeof column === "object" && column && (column.id || column.key)) || key),
      fallbackKey: key,
      label: key === "whatsapp" ? "NOMOR WA" : key === "nama" ? "NAMA" : label.toLocaleUpperCase("id"),
      signature: false,
    };
  }

  function getColumnsForList(listKey) {
    const listColumns = Array.isArray(activity.columns?.[listKey]) ? activity.columns[listKey] : [];
    const configured = listColumns
      .filter((column) => !column || typeof column !== "object" || column.enabled !== false)
      .map(getColumnInfo)
      .filter(Boolean);
    const result = [{ key: "row_number", label: "No.", number: true }, ...configured];
    if (!configured.some((column) => column.signature)) {
      result.push({ key: listKey, label: LISTS[listKey].label, signature: true });
    }
    return result;
  }

  function shouldHideOnPrint(column) {
    return activeList === "uang_saku" && HIDE_PRINT_UANG_SAKU_KEYS.has(column.fallbackKey);
  }

  function applyColumnWidths() {
    const colElements = [...tableColumns.querySelectorAll("col")];
    if (!colElements.length) return;

    const weights = columns.map((column) => {
      if (isPrinting && shouldHideOnPrint(column)) return 0;
      if (column.number) return 4;
      if (column.signature) return 22;
      switch (column.fallbackKey) {
        case "nama": return 24;
        case "instansi": return 20;
        case "desa": return 14;
        case "kecamatan": return 16;
        case "whatsapp": return 19;
        default: return 17;
      }
    });

    const totalWeight = weights.reduce((sum, w) => sum + w, 0) || 1;
    colElements.forEach((col, index) => {
      col.style.width = weights[index] === 0
        ? "0px"
        : `${((weights[index] / totalWeight) * 100).toFixed(4)}%`;
    });
  }

  function renderActivityStatusControl() {
    if (!activity) return;
    if (activity.status === "aktif" || activity.status === "active") {
      statusButton.textContent = "Akhiri Kegiatan";
      statusButton.dataset.status = "selesai";
      statusButton.hidden = false;
    } else if (activity.status === "selesai" || activity.status === "ended") {
      statusButton.textContent = "Aktifkan Kembali";
      statusButton.dataset.status = "aktif";
      statusButton.hidden = false;
    } else {
      statusButton.hidden = true;
    }
  }

  function showStatusNotice(message, isError = false) {
    window.clearTimeout(statusNoticeTimer);
    statusNotice.textContent = message;
    statusNotice.classList.toggle("is-error", isError);
    statusNotice.hidden = false;
    statusNoticeTimer = window.setTimeout(() => {
      statusNotice.hidden = true;
      statusNotice.textContent = "";
    }, 5000);
  }

  function openStatusConfirmation() {
    pendingStatus = statusButton.dataset.status;
    const ending = pendingStatus === "selesai";
    document.querySelector("#activity-status-title").textContent = ending
      ? "Akhiri Kegiatan"
      : "Aktifkan Kembali Kegiatan";
    document.querySelector("#activity-status-message").textContent = ending
      ? "Apakah Anda yakin ingin mengakhiri kegiatan ini? Peserta tidak akan dapat mengisi formulir kegiatan setelah kegiatan diakhiri."
      : "Apakah Anda yakin ingin mengaktifkan kembali kegiatan ini? Peserta dapat mengisi formulir selama kegiatan aktif.";
    document.querySelector("#confirm-activity-status").textContent = ending
      ? "Ya, Akhiri Kegiatan"
      : "Ya, Aktifkan Kembali";
    statusDialog.showModal();
  }

  async function saveActivityStatus() {
    const confirmBtn = document.querySelector("#confirm-activity-status");
    confirmBtn.disabled = true;
    try {
      const response = await fetch("api/ubah-status-kegiatan.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: Number(activity.id),
          status: pendingStatus,
        }),
      });
      const result = await response.json();
      if (!response.ok || result.status !== "success") {
        throw new Error(result.message || "Status kegiatan tidak dapat diperbarui.");
      }

      activity.status = result.new_status;
      renderActivityStatusControl();
      showStatusNotice(result.new_status === "selesai"
        ? "Kegiatan berhasil diakhiri."
        : "Kegiatan berhasil diaktifkan kembali.");
      statusDialog.close();
    } catch (error) {
      console.error("Status kegiatan tidak dapat diperbarui.", error);
      showStatusNotice(error.message || "Status kegiatan tidak dapat diperbarui.", true);
      statusDialog.close();
    } finally {
      pendingStatus = "";
      confirmBtn.disabled = false;
    }
  }

  function renderEventInfo() {
    const event = activity.event || {};
    document.querySelector("#event-name").textContent = event.name || "Kegiatan tanpa nama";
    document.querySelector("#event-date").textContent = formatDate(event.date, true);
    document.querySelector("#event-time").textContent = event.time || "—";
    const locationLines = String(event.location || "").split(/\r?\n/);
    document.querySelector("#event-location").textContent = locationLines[0] || "—";
    const address = String(event.address || locationLines.slice(1).join("\n")).trim();
    if (address) {
      document.querySelector("#event-address").textContent = address;
      document.querySelector("#address-row").hidden = false;
    }

    activeListTitle.textContent = LISTS[activeList].label.toLocaleUpperCase("id");
    document.querySelector("#print-results").textContent = `Cetak ${LISTS[activeList].label}`;
    issuedDate.textContent = "Tanggal dikeluarkan :";
  }

  function renderTabs() {
    tabs.replaceChildren();
    tabs.hidden = activity.selectedLists.length < 2;
    activity.selectedLists.forEach((key) => {
      const button = document.createElement("button");
      button.type = "button";
      button.role = "tab";
      button.id = `tab-${key}`;
      button.dataset.list = key;
      button.setAttribute("aria-selected", String(activeList === key));
      button.className = `results-tab${activeList === key ? " is-active" : ""}`;
      button.textContent = LISTS[key].label;
      tabs.append(button);
    });
  }

  function getCellValue(participant, column) {
    if (column.number) return "";
    if (column.signature) return participant.signatures?.[column.key] || "";
    const data = participant.data && typeof participant.data === "object" ? participant.data : {};
    if (Object.hasOwn(data, column.key)) return data[column.key];
    if (Object.hasOwn(data, column.fallbackKey)) return data[column.fallbackKey];
    return "";
  }

  function getVisibleParticipants() {
    const query = search.value.trim().toLocaleLowerCase("id");
    let visible = activityParticipants.filter((participant) => {
      if (!query) return true;
      const data = participant.data && typeof participant.data === "object" ? participant.data : {};
      return Object.values(data).some((value) => String(value ?? "").toLocaleLowerCase("id").includes(query));
    });
    const sortColumn = columns.find((column) => column.key === sortKey);
    if (sortColumn) {
      visible = [...visible].sort((left, right) => {
        const a = String(getCellValue(left, sortColumn) ?? "").toLocaleLowerCase("id");
        const b = String(getCellValue(right, sortColumn) ?? "").toLocaleLowerCase("id");
        return a.localeCompare(b, "id", { numeric: true }) * sortDirection;
      });
    }
    return visible;
  }

  function addSafeImage(parent, src, className, alt) {
    if (typeof src !== "string" || !src.startsWith("data:image/")) return false;
    const image = document.createElement("img");
    image.className = className === "results-signature" ? "participant-signature results-signature" : className;
    image.src = src;
    image.alt = alt;
    parent.append(image);
    return true;
  }

  function isValidKtpSource(ktp) {
    if (typeof ktp !== "string" || !ktp.trim()) return false;
    return /^data:image\/(?:png|jpeg);base64,/i.test(ktp) || /^uploads\/ktp\/[a-zA-Z0-9._-]+$/.test(ktp);
  }

  function renderTable() {
    columns = getColumnsForList(activeList);
    activeListTitle.textContent = LISTS[activeList].label.toLocaleUpperCase("id");

    tableHead.replaceChildren();
    tableColumns.replaceChildren();
    columns.forEach((column) => {
      const col = document.createElement("col");
      if (shouldHideOnPrint(column)) col.classList.add("hide-on-print");
      tableColumns.append(col);
    });
    applyColumnWidths();

    const headerRow = document.createElement("tr");
    columns.forEach((column) => {
      const th = document.createElement("th");
      th.scope = "col";
      th.textContent = column.number ? "NO" : column.label;
      if (shouldHideOnPrint(column)) th.classList.add("hide-on-print");
      if (!column.number && !column.signature) {
        th.dataset.sortKey = column.key;
        th.tabIndex = 0;
        th.setAttribute("aria-label", `Urutkan berdasarkan ${column.label}`);
        th.setAttribute("aria-sort", sortKey === column.key
          ? sortDirection === 1 ? "ascending" : "descending"
          : "none");
      }
      headerRow.append(th);
    });
    tableHead.append(headerRow);

    const visible = getVisibleParticipants();
    tableBody.replaceChildren();
    visible.forEach((participant, index) => {
      const row = document.createElement("tr");
      const ktpColumn = columns.find((column) => column.fallbackKey === "nama")
        || columns.find((column) => !column.number);
      columns.forEach((column) => {
        const cell = document.createElement("td");
        if (shouldHideOnPrint(column)) cell.classList.add("hide-on-print");
        if (column.number) {
          cell.textContent = String(index + 1);
        } else if (column.signature) {
          if (!addSafeImage(cell, getCellValue(participant, column), "results-signature", `Tanda tangan ${LISTS[activeList].label}`)) {
            cell.textContent = "—";
          }
        } else {
          const rawVal = getCellValue(participant, column);
          const value = column.fallbackKey === "nominal_uang_saku" && rawVal !== ""
            ? formatRupiah(rawVal)
            : String(rawVal ?? "");
          cell.textContent = value || "—";
        }
        if (ktpColumn?.key === column.key && isValidKtpSource(participant.ktp)) {
          const ktpButton = document.createElement("button");
          ktpButton.type = "button";
          ktpButton.className = "results-ktp-button";
          ktpButton.textContent = "Lihat KTP";
          ktpButton.addEventListener("click", () => {
            const rawName = String(participant.data?.nama || "Peserta").trim();
            const safeName = rawName.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "Peserta";
            const extMatch = participant.ktp.match(/\.([a-zA-Z0-9]+)$/) || participant.ktp.match(/^data:image\/([a-zA-Z0-9]+);/);
            const ext = extMatch ? extMatch[1].toLowerCase().replace("jpeg", "jpg") : "jpg";

            currentKtpSrc = participant.ktp;
            currentKtpFilename = `KTP_${safeName}.${ext}`;
            ktpImage.src = currentKtpSrc;
            if (downloadKtpButton) {
              downloadKtpButton.href = currentKtpSrc;
              downloadKtpButton.download = currentKtpFilename;
            }
            ktpDialog.showModal();
          });
          cell.append(document.createElement("br"), ktpButton);
        }
        row.append(cell);
      });
      tableBody.append(row);
    });

    const blankRowCount = Math.max(0, 10 - visible.length);
    for (let index = 0; index < blankRowCount; index += 1) {
      const row = document.createElement("tr");
      row.className = "blank-row sheet-blank-row";
      columns.forEach((column) => {
        const cell = document.createElement("td");
        if (shouldHideOnPrint(column)) cell.classList.add("hide-on-print");
        if (column.number) cell.textContent = String(visible.length + index + 1);
        row.append(cell);
      });
      tableBody.append(row);
    }

    count.textContent = activityParticipants.length === 0
      ? "0 peserta — Belum ada peserta yang mengisi formulir"
      : `${activityParticipants.length} peserta mengirim formulir`;
    if (visible.length === 0 && activityParticipants.length > 0) {
      count.textContent = `${activityParticipants.length} peserta · Tidak ada yang cocok dengan pencarian`;
    }
    tableHead.closest("table").hidden = false;
  }

  function buildFingerprint(raw, peserta) {
    return JSON.stringify({
      status: raw.status,
      count: peserta.length,
      items: peserta.map((p) => [p.id || "", p.updated_at || p.created_at || "", p.data, p.signatures, Boolean(p.ktp)]),
    });
  }

  async function fetchLatestData(id, isInitial = false) {
    if (!isInitial && (document.hidden || isPrinting || ktpDialog?.open || statusDialog?.open)) {
      return;
    }
    try {
      const response = await fetch(`api/get-kegiatan.php?id=${encodeURIComponent(id)}&_t=${Date.now()}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!response.ok) {
        if (isInitial) unavailable.hidden = false;
        return;
      }

      const result = await response.json();
      if (result.status !== "success" || !result.kegiatan) {
        if (isInitial) unavailable.hidden = false;
        return;
      }

      const raw = result.kegiatan;
      const peserta = Array.isArray(result.peserta) ? result.peserta : [];
      const fingerprint = buildFingerprint(raw, peserta);

      if (!isInitial && fingerprint === lastDataFingerprint) {
        return;
      }

      const prevCount = activityParticipants.length;
      lastDataFingerprint = fingerprint;
      activity = {
        id: String(raw.id),
        status: raw.status,
        selectedLists: Array.isArray(raw.jenis_daftar)
          ? raw.jenis_daftar.filter((key) => Object.hasOwn(LISTS, key))
          : [],
        columns: raw.konfigurasi_kolom && typeof raw.konfigurasi_kolom === "object" ? raw.konfigurasi_kolom : {},
        event: {
          name: raw.nama_kegiatan,
          date: raw.tanggal,
          time: raw.waktu,
          location: raw.tempat,
        },
      };

      if (!activity.selectedLists.length) {
        if (isInitial) unavailable.hidden = false;
        return;
      }

      activityParticipants = peserta;
      if (!activeList || !activity.selectedLists.includes(activeList)) {
        activeList = activity.selectedLists[0];
      }

      renderActivityStatusControl();
      renderEventInfo();
      renderTabs();
      renderTable();

      if (isInitial) {
        content.hidden = false;
      } else if (peserta.length > prevCount) {
        const diff = peserta.length - prevCount;
        showStatusNotice(`+${diff} peserta baru masuk otomatis.`);
      }
    } catch (error) {
      if (isInitial) {
        console.error("Hasil kegiatan tidak dapat dibaca.", error);
        unavailable.hidden = false;
      }
    }
  }

  function startRealtimeSync(id) {
    if (pollTimer) window.clearInterval(pollTimer);
    pollTimer = window.setInterval(() => fetchLatestData(id, false), 3000);

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) fetchLatestData(id, false);
    });

    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("absensi_kegiatan_sync");
      channel.addEventListener("message", (event) => {
        if (String(event.data?.kegiatan_id || "") === String(id)) {
          fetchLatestData(id, false);
        }
      });
    }

    window.addEventListener("storage", (event) => {
      if (event.key === "absensi.lastSyncSignal" && event.newValue) {
        try {
          const payload = JSON.parse(event.newValue);
          if (String(payload.kegiatan_id || "") === String(id)) {
            fetchLatestData(id, false);
          }
        } catch (_) {}
      }
    });
  }

  async function initialize() {
    if (getStoredRole() !== "pegawai") {
      window.location.replace("index.html");
      return;
    }
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) {
      unavailable.hidden = false;
      return;
    }

    await fetchLatestData(id, true);
    startRealtimeSync(id);
  }

  function csvEscape(value) {
    let text = String(value ?? "");
    if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  function exportCsv() {
    const exportColumns = columns;
    const rows = [
      exportColumns.map((column) => column.number ? "NO" : column.label),
      ...getVisibleParticipants().map((participant, index) =>
        exportColumns.map((column) => {
          if (column.number) return index + 1;
          const value = getCellValue(participant, column);
          return column.signature ? (value ? "Ada" : "Belum ada") : value;
        })),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(csvEscape).join(",")).join("\r\n")}`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `hasil-${slugify(activity.event?.name || "kegiatan")}-${activeList}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  tabs.addEventListener("click", (event) => {
    const button = event.target.closest("[data-list]");
    if (!button) return;
    activeList = button.dataset.list;
    renderTabs();
    renderEventInfo();
    renderTable();
  });
  search.addEventListener("input", renderTable);
  tableHead.addEventListener("click", (event) => {
    const header = event.target.closest("th[data-sort-key]");
    if (!header) return;
    if (sortKey === header.dataset.sortKey) sortDirection *= -1;
    else {
      sortKey = header.dataset.sortKey;
      sortDirection = 1;
    }
    renderTable();
  });
  tableHead.addEventListener("keydown", (event) => {
    const header = event.target.closest("th[data-sort-key]");
    if (!header || !["Enter", " "].includes(event.key)) return;
    event.preventDefault();
    if (sortKey === header.dataset.sortKey) sortDirection *= -1;
    else {
      sortKey = header.dataset.sortKey;
      sortDirection = 1;
    }
    renderTable();
  });
  document.querySelector("#export-results").addEventListener("click", exportCsv);
  document.querySelector("#print-results").addEventListener("click", () => {
    isPrinting = true;
    applyColumnWidths();
    window.print();
  });
  window.addEventListener("beforeprint", () => {
    isPrinting = true;
    applyColumnWidths();
  });
  window.addEventListener("afterprint", () => {
    isPrinting = false;
    applyColumnWidths();
  });
  statusButton.addEventListener("click", openStatusConfirmation);
  document.querySelector("#cancel-activity-status").addEventListener("click", () => {
    pendingStatus = "";
    statusDialog.close();
  });
  document.querySelector("#confirm-activity-status").addEventListener("click", saveActivityStatus);

  if (downloadKtpButton) {
    downloadKtpButton.addEventListener("click", async (event) => {
      event.preventDefault();
      if (!currentKtpSrc) return;
      try {
        const res = await fetch(currentKtpSrc);
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const tempLink = document.createElement("a");
        tempLink.href = blobUrl;
        tempLink.download = currentKtpFilename;
        document.body.appendChild(tempLink);
        tempLink.click();
        tempLink.remove();
        URL.revokeObjectURL(blobUrl);
      } catch (err) {
        console.error("Gagal mengunduh KTP:", err);
      }
    });
  }

  document.querySelector("#close-ktp-dialog").addEventListener("click", () => {
    ktpDialog.close();
    ktpImage.removeAttribute("src");
    currentKtpSrc = "";
    if (downloadKtpButton) downloadKtpButton.removeAttribute("href");
  });
  ktpDialog.addEventListener("close", () => {
    ktpImage.removeAttribute("src");
    currentKtpSrc = "";
    if (downloadKtpButton) downloadKtpButton.removeAttribute("href");
  });
  document.addEventListener("DOMContentLoaded", initialize);
})();