const form = document.querySelector("#login-form");
const usernameInput = document.querySelector("#username");
const passwordInput = document.querySelector("#password");
const errorMessage = document.querySelector("#login-error");
const passwordToggle = document.querySelector("#password-toggle");
const roleOptions = [...document.querySelectorAll("[data-login-role]")];
const loginDescription = document.querySelector(".login-card-heading p");
const loginTopLabel = document.querySelector(".login-top-label");
const demoHint = document.querySelector("#demo-hint");
const submitButton = form.querySelector('button[type="submit"]');
let selectedRole = "pegawai";
let isSubmitting = false;

function selectRole(role) {
  selectedRole = role;
  roleOptions.forEach((option) => {
    const selected = option.dataset.loginRole === role;
    option.classList.toggle("is-selected", selected);
    option.setAttribute("aria-pressed", String(selected));
  });
  const isParticipant = role === "peserta";
  loginDescription.textContent = isParticipant
    ? "Masuk sebagai peserta untuk mengisi data kegiatan sosialisasi."
    : "Masuk sebagai pegawai untuk mengelola kegiatan sosialisasi.";
  loginTopLabel.textContent = isParticipant ? "Portal peserta" : "Portal pegawai";
  demoHint.innerHTML = isParticipant
    ? 'Demo login: <strong>peserta</strong> / <strong>peserta123</strong>'
    : 'Demo login: <strong>pegawai</strong> / <strong>pegawai123</strong>';
  clearLoginError();
}

function showLoginError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
  usernameInput.setAttribute("aria-invalid", usernameInput.value.trim() ? "false" : "true");
  passwordInput.setAttribute("aria-invalid", passwordInput.value ? "false" : "true");
}

function clearLoginError() {
  errorMessage.hidden = true;
  errorMessage.textContent = "";
  usernameInput.removeAttribute("aria-invalid");
  passwordInput.removeAttribute("aria-invalid");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSubmitting) return;

  const username = usernameInput.value.trim();
  const password = passwordInput.value;

  if (!username || !password) {
    showLoginError("Username dan password wajib diisi.");
    (!username ? usernameInput : passwordInput).focus();
    return;
  }

  isSubmitting = true;
  submitButton.disabled = true;
  submitButton.textContent = "Memproses...";

  try {
    const response = await fetch("api/login.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: selectedRole,
        username,
        password,
      }),
    });

    const result = await response.json();

    if (!response.ok || result.status !== "success") {
      showLoginError(result.message || "Username atau password yang Anda masukkan tidak sesuai.");
      passwordInput.focus();
      passwordInput.select();
      return;
    }

    clearLoginError();
    sessionStorage.setItem("role", selectedRole);
    localStorage.setItem("role", selectedRole);
    if (result.user) {
      localStorage.setItem("pegawaiUser", JSON.stringify(result.user));
    }

    window.location.href = selectedRole === "pegawai" ? "pilih-daftar.html" : "peserta/peserta.html";
  } catch (error) {
    console.error("Login gagal diproses.", error);
    showLoginError("Tidak dapat terhubung ke server. Pastikan Laragon aktif.");
  } finally {
    isSubmitting = false;
    submitButton.disabled = false;
    submitButton.textContent = "Masuk";
  }
});

roleOptions.forEach((option) => {
  option.addEventListener("click", () => selectRole(option.dataset.loginRole));
});

passwordToggle.addEventListener("click", () => {
  const isPassword = passwordInput.type === "password";
  passwordInput.type = isPassword ? "text" : "password";
  passwordToggle.setAttribute("aria-label", isPassword ? "Sembunyikan password" : "Tampilkan password");
  passwordToggle.setAttribute("aria-pressed", String(isPassword));
});

form.addEventListener("input", clearLoginError);