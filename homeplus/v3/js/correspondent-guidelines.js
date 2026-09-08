(function () {
  const storageKey = "homeplus-company-login-prototype";
  const isLocalPreview = ["127.0.0.1", "localhost"].includes(window.location.hostname);
  const loading = document.getElementById("guidelinesLoading");
  const app = document.getElementById("guidelinesApp");
  const signedInAs = document.getElementById("guidelinesSignedInAs");
  const roleBadge = document.getElementById("guidelinesRoleBadge");
  const logout = document.getElementById("guidelinesLogout");

  function localSession() {
    try { return JSON.parse(sessionStorage.getItem(storageKey)); } catch (_) { return null; }
  }

  async function getSession() {
    if (isLocalPreview) return localSession();
    const response = await fetch("/api/session", { credentials: "same-origin" });
    if (!response.ok) return null;
    const payload = await response.json();
    return payload.user || null;
  }

  function showApp(user) {
    signedInAs.textContent = user.name;
    roleBadge.textContent = user.role === "admin" ? "Administrator" : "Read only";
    roleBadge.classList.toggle("admin", user.role === "admin");
    loading.hidden = true;
    app.hidden = false;
  }

  logout.addEventListener("click", async () => {
    if (isLocalPreview) {
      sessionStorage.removeItem(storageKey);
    } else {
      await fetch("/api/session", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
    }
    window.location.href = "company-login.html";
  });

  getSession().then((user) => {
    if (!user) {
      window.location.href = "company-login.html";
      return;
    }
    showApp(user);
  }).catch(() => { window.location.href = "company-login.html"; });
})();
