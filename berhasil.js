const LISTS = {
  hadir: "Daftar Hadir",
  souvenir: "Suvenir",
  uang_saku: "Uang Saku",
};

function formatDate(dateValue) {
  if (!dateValue) return "";
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(date);
}

function renderActivity(activity) {
  const event = activity?.event || {};
  if (event.name) document.querySelector("#success-event-name").textContent = event.name;
  if (event.date) {
    const formattedDate = formatDate(event.date);
    if (formattedDate) document.querySelector("#success-event-date").textContent = formattedDate;
  }
  if (event.time) document.querySelector("#success-event-time").textContent = event.time;

  const badges = document.querySelector("#success-list-badges");
  badges.replaceChildren();
  const selectedLists = Array.isArray(activity?.selectedLists) ? activity.selectedLists : [];
  selectedLists.filter((key) => Object.hasOwn(LISTS, key)).forEach((key) => {
    const badge = document.createElement("span");
    badge.className = `success-list-badge ${key}`;
    badge.textContent = LISTS[key];
    badges.append(badge);
  });
  if (!badges.children.length) {
    const empty = document.createElement("span");
    empty.className = "success-list-empty";
    empty.textContent = "Belum ada daftar";
    badges.append(empty);
  }
}

async function initializeSuccessPage() {
  try {
    if (localStorage.getItem("role") !== "pegawai") {
      window.location.replace("index.html");
      return;
    }

    const requestedId = new URLSearchParams(window.location.search).get("id");
    const localCreated = JSON.parse(localStorage.getItem("createdEvent") || "null")
      || JSON.parse(localStorage.getItem("createdActivity") || "null");
    const targetId = requestedId || localCreated?.id || "";

    const apiUrl = targetId
      ? `api/get-kegiatan.php?id=${encodeURIComponent(String(targetId))}`
      : "api/get-kegiatan.php";

    const response = await fetch(apiUrl, { cache: "no-store" });
    if (!response.ok) {
      throw new Error("Gagal memuat detail kegiatan dari server.");
    }

    const result = await response.json();
    const raw = Array.isArray(result.kegiatan) ? result.kegiatan[0] : result.kegiatan;

    if (result.status === "success" && raw) {
      renderActivity({
        id: String(raw.id),
        selectedLists: Array.isArray(raw.jenis_daftar) ? raw.jenis_daftar : [],
        event: {
          name: raw.nama_kegiatan,
          date: raw.tanggal,
          time: raw.waktu,
          location: raw.tempat,
        },
      });
      return;
    }

    // Fallback jika kegiatan belum ditemukan di database
    if (localCreated && typeof localCreated === "object" && localCreated.event) {
      renderActivity(localCreated);
      return;
    }

    window.location.replace("daftar-kegiatan.html");
  } catch (error) {
    console.error("Data kegiatan tidak dapat dimuat.", error);
    const fallback = JSON.parse(localStorage.getItem("createdEvent") || "null");
    if (fallback?.event) {
      renderActivity(fallback);
    }
  }
}

document.addEventListener("DOMContentLoaded", initializeSuccessPage);

document.querySelector("#new-event-button").addEventListener("click", () => {
  try {
    window.SosialisasiApp.clearTemporaryData();
  } catch (error) {
    console.error("Konfigurasi sementara tidak dapat dibersihkan.", error);
    return;
  }
  window.location.href = "pilih-daftar.html";
});