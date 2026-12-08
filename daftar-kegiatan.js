const LISTS = {
  hadir: "Daftar Hadir",
  souvenir: "Suvenir",
  uang_saku: "Uang Saku",
};
const list = document.querySelector("#activity-list");
const error = document.querySelector("#activity-list-error");
let cachedActivities = [];

function formatDate(dateValue) {
  return window.SosialisasiApp.formatDate(dateValue) || "Tanggal belum diatur";
}

async function deleteActivity(activity) {
  const name = activity.nama_kegiatan || "kegiatan ini";
  const confirmed = window.confirm(
    `Apakah Anda yakin ingin menghapus kegiatan "${name}" beserta seluruh data pesertanya?\n\nTindakan ini tidak dapat dibatalkan.`
  );
  if (!confirmed) return;

  try {
    const response = await fetch("api/hapus-kegiatan.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: Number(activity.id) }),
    });
    const result = await response.json();

    if (!response.ok || result.status !== "success") {
      throw new Error(result.message || "Gagal menghapus kegiatan.");
    }

    cachedActivities = cachedActivities.filter((item) => String(item.id) !== String(activity.id));
    renderActivities(cachedActivities);
  } catch (err) {
    console.error("Kegiatan tidak dapat dihapus.", err);
    error.textContent = err.message || "Terjadi kesalahan saat menghapus kegiatan.";
    error.hidden = false;
  }
}

function renderActivities(activities) {
  cachedActivities = activities;
  list.replaceChildren();
  document.querySelector("#activity-count").textContent = `${activities.length} kegiatan`;
  if (activities.length === 0) {
    const empty = document.createElement("div");
    empty.className = "activity-list-empty";
    empty.textContent = "Belum ada kegiatan yang dibuat.";
    list.append(empty);
    return;
  }

  activities.forEach((activity) => {
    const card = document.createElement("article");
    card.className = "activity-item";
    const details = document.createElement("div");
    details.className = "activity-item-details";
    const title = document.createElement("h3");
    title.textContent = activity.nama_kegiatan || "Kegiatan tanpa nama";
    const metadata = document.createElement("p");
    metadata.textContent = `${formatDate(activity.tanggal)} · ${activity.waktu || "Waktu belum diatur"} · ${activity.tempat || "Tempat belum diatur"}`;
    details.append(title, metadata);

    const tags = document.createElement("div");
    tags.className = "activity-item-lists";
    (Array.isArray(activity.jenis_daftar) ? activity.jenis_daftar : []).forEach((key) => {
      if (!Object.hasOwn(LISTS, key)) return;
      const tag = document.createElement("span");
      tag.className = `activity-tag ${key}`;
      tag.textContent = LISTS[key];
      tags.append(tag);
    });

    const state = document.createElement("span");
    const isActive = activity.status === "aktif" || activity.status === "active";
    state.className = `activity-state ${isActive ? "is-active" : "is-ended"}`;
    state.textContent = isActive ? "Aktif" : activity.status === "selesai" || activity.status === "ended" ? "Selesai" : "Draft";
    const actions = document.createElement("div");
    actions.className = "activity-item-actions";
    actions.append(state);
    if (activity.id != null && String(activity.id)) {
      const resultLink = document.createElement("a");
      resultLink.className = "button button-secondary activity-results-link";
      resultLink.href = `hasil-kegiatan.html?id=${encodeURIComponent(String(activity.id))}`;
      resultLink.textContent = "Lihat Data Peserta";
      actions.append(resultLink);

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "button button-secondary";
      deleteBtn.style.color = "#b91c1c";
      deleteBtn.style.borderColor = "#fecaca";
      deleteBtn.textContent = "Hapus";
      deleteBtn.addEventListener("click", () => deleteActivity(activity));
      actions.append(deleteBtn);
    }
    card.append(details, tags, actions);
    list.append(card);
  });
}

async function loadActivitiesFromDatabase() {
  try {
    if (localStorage.getItem("role") !== "pegawai") {
      window.location.replace("index.html");
      return;
    }

    const response = await fetch("api/get-kegiatan.php", { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Gagal mengambil daftar kegiatan dari server.");
    }

    const result = await response.json();
    if (result.status !== "success") {
      throw new Error(result.message || "Gagal memuat daftar kegiatan.");
    }

    error.hidden = true;
    renderActivities(Array.isArray(result.kegiatan) ? result.kegiatan : []);
  } catch (exception) {
    console.error("Daftar kegiatan tidak dapat dibaca.", exception);
    error.textContent = exception.message || "Daftar kegiatan tidak dapat dibaca dari database.";
    error.hidden = false;
    renderActivities([]);
  }
}

document.addEventListener("DOMContentLoaded", loadActivitiesFromDatabase);