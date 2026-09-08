(function () {
  const storageKey = "homeplus-company-login-prototype";
  const isLocalPreview = ["127.0.0.1", "localhost"].includes(window.location.hostname)
    || (/^(?:www\.)?sysoftware\.com$/i.test(window.location.hostname)
      && window.location.pathname.startsWith("/homeplus/v3/"));
  const loginPanel = document.getElementById("companyLoginPanel");
  const dashboard = document.getElementById("companyDashboard");
  const form = document.getElementById("companyLoginForm");
  const error = document.getElementById("companyLoginError");
  const signedInAs = document.getElementById("companySignedInAs");
  const roleBadge = document.getElementById("companyRoleBadge");
  const logout = document.getElementById("companyLogout");
  const lenderCardUpdated = document.getElementById("lenderCardUpdated");

  if (!loginPanel || !dashboard || !form || !error || !signedInAs || !roleBadge || !logout) return;

  function localAccount(username, password) {
    if (username === "homeplus" && password === "homeplus") return { username, role: "read-only", name: "HomePlus Staff" };
    if (username === "admin" && password === "admin") return { username, role: "admin", name: "Administrator" };
    return null;
  }

  function writeLocalSession(user) {
    if (!isLocalPreview) return;
    try { sessionStorage.setItem(storageKey, JSON.stringify(user)); } catch (_) {}
  }

  function readLocalSession() {
    if (!isLocalPreview) return null;
    try { return JSON.parse(sessionStorage.getItem(storageKey)); } catch (_) { return null; }
  }

  function clearLocalSession() {
    try { sessionStorage.removeItem(storageKey); } catch (_) {}
  }

  function showDashboard(user) {
    if (!user) return;
    loginPanel.hidden = true;
    dashboard.hidden = false;
    signedInAs.textContent = user.name;
    roleBadge.textContent = user.role === "admin" ? "Administrator" : "Read only";
    roleBadge.classList.toggle("admin", user.role === "admin");
    document.body.dataset.companyRole = user.role;
    document.querySelectorAll("[data-admin-only]").forEach((element) => {
      element.hidden = user.role !== "admin";
    });
    document.querySelectorAll("[data-readonly-only]").forEach((element) => {
      element.hidden = user.role === "admin";
    });
    writeLocalSession(user);
    updateLenderDate();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function updateLenderDate() {
    if (!lenderCardUpdated || isLocalPreview) return;
    try {
      const response = await fetch("/api/lenders/meta", { credentials: "same-origin" });
      if (!response.ok) return;
      const payload = await response.json();
      if (!payload.last_updated) return;
      const normalized = payload.last_updated.includes("T")
        ? payload.last_updated
        : payload.last_updated.replace(" ", "T") + "Z";
      const date = new Date(normalized);
      if (Number.isNaN(date.getTime())) return;
      lenderCardUpdated.textContent = `Last Updated: ${date.toLocaleDateString("en-US", {
        month: "2-digit",
        day: "2-digit",
        year: "numeric",
      })}`;
    } catch (_) {
      // Keep the published fallback date if the status request is unavailable.
    }
  }

  function showLogin() {
    dashboard.hidden = true;
    loginPanel.hidden = false;
    delete document.body.dataset.companyRole;
    clearLocalSession();
    form.reset();
    error.hidden = true;
    document.getElementById("companyUsername").focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function getSession() {
    if (isLocalPreview) return readLocalSession();
    const response = await fetch("/api/session", { credentials: "same-origin" });
    if (!response.ok) return null;
    const payload = await response.json();
    return payload.user || null;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const username = form.elements.username.value.trim().toLowerCase();
    const password = form.elements.password.value;
    error.hidden = true;
    form.querySelector("button[type='submit']").disabled = true;

    try {
      let user;
      if (isLocalPreview) {
        user = localAccount(username, password);
        if (!user) throw new Error("The username or password is incorrect.");
      } else {
        const response = await fetch("/api/session", {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ username, password }),
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Unable to sign in.");
        user = payload.user;
      }
      form.reset();
      showDashboard(user);
    } catch (requestError) {
      error.textContent = requestError.message || "Unable to sign in.";
      error.hidden = false;
      document.getElementById("companyPassword").focus();
    } finally {
      form.querySelector("button[type='submit']").disabled = false;
    }
  });

  logout.addEventListener("click", async () => {
    if (!isLocalPreview) {
      await fetch("/api/session", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
    }
    showLogin();
  });

  getSession().then((user) => {
    if (user) showDashboard(user);
  }).catch(() => {});
})();
