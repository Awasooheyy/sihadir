(function () {
  "use strict";

  document.addEventListener("DOMContentLoaded", async () => {
    const success = document.querySelector("#participant-success");
    const unavailable = document.querySelector("#submission-unavailable");

    try {
      const rawParticipant = localStorage.getItem("sosialisasi.participantData");
      const participant = rawParticipant ? JSON.parse(rawParticipant) : null;
      if (!participant || typeof participant !== "object" || !participant.submittedAt || !participant.eventId) {
        unavailable.hidden = false;
        return;
      }

      // Ambil nama kegiatan asli dari database MySQL
      let eventName = participant.eventInfo?.name || "";
      let submittedAtText = "";

      try {
        const response = await fetch(`../api/get-kegiatan.php?id=${encodeURIComponent(String(participant.eventId))}`, {
          cache: "no-store",
        });
        if (response.ok) {
          const result = await response.json();
          if (result.status === "success" && result.kegiatan) {
            eventName = result.kegiatan.nama_kegiatan || eventName;

            // Cocokkan waktu simpan dari database jika tersedia
            const matchedPeserta = Array.isArray(result.peserta)
              ? result.peserta.find((item) => String(item.id) === String(participant.id))
              : null;
            if (matchedPeserta?.submittedAt) {
              submittedAtText = matchedPeserta.submittedAt.replace(" ", "T");
            }
          }
        }
      } catch (fetchError) {
        console.warn("Menggunakan data cadangan lokal untuk halaman konfirmasi.", fetchError);
      }

      document.querySelector("#success-event-name").textContent = eventName || "Kegiatan Sosialisasi";

      const submittedAt = new Date(submittedAtText || participant.submittedAt);
      document.querySelector("#success-submission-time").textContent = Number.isNaN(submittedAt.getTime())
        ? "Data peserta telah diterima."
        : `Dikirim pada ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short" }).format(submittedAt)}`;

      success.hidden = false;
    } catch (error) {
      console.error("Status pengiriman peserta tidak dapat dibaca.", error);
      unavailable.hidden = false;
    }
  });
})();