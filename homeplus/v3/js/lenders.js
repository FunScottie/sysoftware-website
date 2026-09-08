(function () {
  const isLocalPreview = ["127.0.0.1", "localhost"].includes(window.location.hostname)
    || (/^(?:www\.)?sysoftware\.com$/i.test(window.location.hostname)
      && window.location.pathname.startsWith("/homeplus/v3/"));
  const storageKey = "homeplus-company-login-prototype";
  const state = {
    records: [],
    groups: [],
    notices: [],
    sourceUpdated: "",
    approvedStates: [],
    tierCategories: [],
    logoMap: {},
    user: null,
    sortKey: "name",
    sortDirection: "asc",
    view: "list",
  };

  const loading = document.getElementById("lenderLoading");
  const app = document.getElementById("lenderApp");
  const tableHead = document.getElementById("lenderTableHead");
  const tableBody = document.getElementById("lenderTableBody");
  const tableShell = document.getElementById("lenderTableShell");
  const logoGallery = document.getElementById("lenderLogoGallery");
  const viewTabs = [...document.querySelectorAll("[data-lender-view]")];
  const empty = document.getElementById("lenderEmpty");
  const search = document.getElementById("lenderSearch");
  const tierFilter = document.getElementById("lenderTierFilter");
  const programFilter = document.getElementById("lenderProgramFilter");
  const clearFilters = document.getElementById("lenderClearFilters");
  const addButton = document.getElementById("lenderAdd");
  const dialog = document.getElementById("lenderDialog");
  const detailDialog = document.getElementById("lenderDetailDialog");
  const detailContent = document.getElementById("lenderDetailContent");
  const form = document.getElementById("lenderForm");
  const formError = document.getElementById("lenderFormError");
  let editingRecord = null;
  let detailRecord = null;
  let detailPassword = "";

  const columns = [
    { key: "name", label: "Lender" },
    { key: "tiers", label: "Tier" },
    { key: "programs", label: "Programs" },
    { key: "contact_name", label: "Contact" },
    { key: "notes", label: "Key notes" },
  ];

  function visibleColumns() {
    return state.user.role === "admin"
      ? columns.filter((column) => column.key !== "notes")
      : columns;
  }

  const defaultApprovedStates = [
    "AZ", "CA", "CO", "FL", "GA", "HI", "ID", "IL", "MD", "MT", "NC",
    "NM", "NV", "OR", "TN", "TX", "UT", "WA",
  ];
  const defaultTierCategories = [
    "Correspondent Lenders", "Tier 1", "Tier 2", "Lenders of Last Resort",
  ];

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
    })[character]);
  }

  function localSession() {
    try { return JSON.parse(sessionStorage.getItem(storageKey)); } catch (_) { return null; }
  }

  function safeWebsite(value) {
    const text = String(value || "").trim();
    if (!text) return "";
    const candidate = /^https?:\/\//i.test(text) ? text : `https://${text}`;
    try {
      const url = new URL(candidate);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch (_) {
      return "";
    }
  }

  function lenderIdentity(value) {
    const raw = String(value || "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "");
    const basic = String(value || "")
      .toLowerCase()
      .replace(/\([^)]*\)/g, " ")
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, "")
      .replace(/(?:incorporated|corporation|company)$/g, "");
    const aliases = {
      "5thstcapital": "5thstcapital",
      "acrasubprime": "acralending",
      "archome": "archomes",
      "archomeeq": "archomes",
      "ardri": "ardri",
      "axosbank": "axosbank",
      "cardinal": "cardinalwholesale",
      "carrington": "carringtonmortgageservices",
      "financeofamericafar": "financeofamericareverse",
      "financeofamericareversereversemortgage": "financeofamericareverse",
      "equitywavelender": "equitywavelending",
      "equitywavelending": "equitywavelending",
      "financeofamericareverse": "financeofamericareverse",
      "firstsavingsbank": "fsbfirstsavingsbank",
      "firstsavingsbankfsb": "fsbfirstsavingsbank",
      "fsbfirstsavingsbank": "fsbfirstsavingsbank",
      "foundationmortgage": "foundationsmortgage",
      "fundloans": "fundloans",
      "greenboxloan": "greenboxloan",
      "greenboxloaninc": "greenboxloan",
      "greenboxloans": "greenboxloan",
      "greenboxloansinc": "greenboxloan",
      "homexpressmortgage": "homexpressmortgagecorp",
      "jetmortgage": "jetmortgage",
      "lendsuremortgagecorpsubprime": "lendsuremortgagecorp",
      "luxurymortgage": "luxurymortgagecorp",
      "missionfederalcommercialonly": "missionfederalcreditunion",
      "missionfederalcreditunionmultifamilyandcommercialloanprograms": "missionfederalcreditunion",
      "newfi": "newfi",
      "newrez": "newrezva",
      "newrezva": "newrezva",
      "pcfwholesale": "pfcwholesale",
      "pennymac": "pennymac",
      "pennymaccorrespondent": "pennymac",
      "pennymactpo": "pennymac",
      "pfcwholesale": "pfcwholesale",
      "plazahomemortgage": "plazamortgage",
      "quorum": "quorumfcu",
      "remn": "remnwholesale",
      "sunwest": "sunwestmortgage",
      "theloanstore": "theloanstore",
      "theloanstorewashomepoint": "theloanstore",
      "unitedwholesalemortgage": "uwmunitedwholesalemortgage",
      "uwmunitedwholesalemortgage": "uwmunitedwholesalemortgage",
      "valerefinancial": "valere",
      "verusmcwholesale": "verusmc",
    };
    return aliases[raw] || aliases[basic] || basic;
  }

  function tierCategory(record) {
    if (defaultTierCategories.includes(record.tier)) return record.tier;
    if (record.channel === "Correspondent" && record.tier === "1st Tier") return "Correspondent Lenders";
    if (record.channel === "Brokered" && record.tier === "1st Tier") return "Tier 1";
    if (record.channel === "Brokered" && record.tier === "2nd Tier") return "Tier 2";
    if (record.channel === "Specialty" || record.tier === "Specialty") return "Lenders of Last Resort";
    return "";
  }

  function orderedUnique(values, preferredOrder = []) {
    const unique = [...new Set(values.filter(Boolean))];
    return unique.sort((left, right) => {
      const leftIndex = preferredOrder.indexOf(left);
      const rightIndex = preferredOrder.indexOf(right);
      if (leftIndex !== -1 || rightIndex !== -1) {
        if (leftIndex === -1) return 1;
        if (rightIndex === -1) return -1;
        return leftIndex - rightIndex;
      }
      return left.localeCompare(right, undefined, { numeric: true });
    });
  }

  function allowedStates(records) {
    const approved = new Set(state.approvedStates.length ? state.approvedStates : defaultApprovedStates);
    return orderedUnique(records.flatMap((record) => record.states || []).filter((code) => approved.has(code)), state.approvedStates);
  }

  function buildGroups() {
    const grouped = new Map();
    state.records.forEach((record) => {
      const identity = lenderIdentity(record.name);
      if (!grouped.has(identity)) grouped.set(identity, []);
      grouped.get(identity).push(record);
    });
    state.groups = [...grouped.entries()].map(([identity, records]) => {
      const directory = records.find((record) => record.list_type === "directory");
      const primary = directory || records[0];
      const firstValue = (field) => records.find((record) => record[field])?.[field] || "";
      return {
        ...primary,
        id: primary.id,
        identity,
        records,
        name: directory?.name || primary.name,
        tiers: orderedUnique(records.map(tierCategory), state.tierCategories),
        programs: orderedUnique(records.flatMap((record) => record.programs || [])),
        states: allowedStates(records),
        contact_name: directory?.contact_name || firstValue("contact_name"),
        email: directory?.email || firstValue("email"),
        phone: directory?.phone || firstValue("phone"),
        website: directory?.website || firstValue("website"),
        notes: directory?.notes || firstValue("notes"),
      };
    });
  }

  function logoPath(name) {
    return state.logoMap[lenderIdentity(name)] || "";
  }

  function logoMarkup(record, variant = "row") {
    const path = logoPath(record.name);
    const fallback = escapeHtml((record.name || "L").trim().charAt(0).toUpperCase());
    return path
      ? `<span class="lender-logo lender-logo-${variant}"><img src="${escapeHtml(path)}" alt="${escapeHtml(record.name)} logo" loading="lazy" /></span>`
      : `<span class="lender-logo lender-logo-${variant} lender-logo-fallback" aria-hidden="true">${fallback}</span>`;
  }

  function chips(items) {
    if (!items?.length) return '<span class="lender-muted">Not listed</span>';
    return `<div class="lender-chips">${items.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div>`;
  }

  function status(value) {
    const label = value || "Active";
    return `<span class="lender-status lender-status-${escapeHtml(label.toLowerCase().replace(/\s+/g, "-"))}">${escapeHtml(label)}</span>`;
  }

  function contactCell(record) {
    const pieces = [];
    if (record.contact_name) pieces.push(`<strong>${escapeHtml(record.contact_name)}</strong>`);
    if (record.email) pieces.push(`<a href="mailto:${encodeURIComponent(record.email)}">${escapeHtml(record.email)}</a>`);
    if (record.phone) pieces.push(`<a href="tel:${escapeHtml(record.phone.replace(/[^\d+]/g, ""))}">${escapeHtml(record.phone)}</a>`);
    const website = safeWebsite(record.website);
    if (website) pieces.push(`<a href="${escapeHtml(website)}" target="_blank" rel="noopener">Website ↗</a>`);
    return pieces.length ? `<div class="lender-contact">${pieces.join("")}</div>` : '<span class="lender-muted">Not listed</span>';
  }

  function feeCell(record) {
    const fees = [
      ["UW", record.underwriting_fee],
      ["Tax", record.tax_fee],
      ["Flood", record.flood_fee],
      ["Doc", record.doc_draw_fee],
    ].filter(([, value]) => value);
    if (!fees.length) return '<span class="lender-muted">Not listed</span>';
    return `<dl class="lender-fees">${fees.map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>`;
  }

  function programsAndNotes(record) {
    const note = record.notes ? `<p class="lender-row-note">${escapeHtml(record.notes)}</p>` : "";
    return chips(record.programs) + note;
  }

  function detailValue(label, value, options = {}) {
    const isEmpty = value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length);
    let rendered = '<span class="lender-detail-missing">Not provided</span>';
    if (!isEmpty) {
      rendered = escapeHtml(value);
      if (options.type === "email") rendered = `<a href="mailto:${escapeHtml(value)}">${escapeHtml(value)}</a>`;
      if (options.type === "phone") rendered = `<a href="tel:${escapeHtml(String(value).replace(/[^\d+]/g, ""))}">${escapeHtml(value)}</a>`;
      if (options.type === "website") {
        const href = safeWebsite(value);
        rendered = href
          ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">Open link <span aria-hidden="true">↗</span></a>`
          : escapeHtml(value);
      }
      if (options.type === "list") rendered = chips(value);
      if (options.type === "secret") {
        rendered = `<span class="lender-secret-value" id="lenderPasswordValue">••••••••••</span><button class="lender-secret-toggle" type="button" data-action="toggle-password" aria-pressed="false">Show</button>`;
      }
    }
    const classes = ["lender-detail-value", options.wide ? "wide" : "", options.multiline ? "multiline" : "", options.type === "secret" ? "secret" : ""].filter(Boolean).join(" ");
    return `<div class="${classes}"><dt>${escapeHtml(label)}</dt><dd>${rendered}</dd></div>`;
  }

  function detailSection(title, icon, content, extraClass = "") {
    return `<section class="lender-detail-section ${extraClass}">
      <h3><span class="material-symbols-rounded" aria-hidden="true">${escapeHtml(icon)}</span>${escapeHtml(title)}</h3>
      ${content}
    </section>`;
  }

  function relatedRecords(record) {
    if (record.records) return record.records;
    const identity = lenderIdentity(record.name);
    return state.records.filter((item) => lenderIdentity(item.name) === identity);
  }

  function tierPlacement(record, selectedId) {
    const fees = [
      detailValue("Underwriting", record.underwriting_fee),
      detailValue("Tax service", record.tax_fee),
      detailValue("Flood certification", record.flood_fee),
      detailValue("Document preparation", record.doc_draw_fee),
    ].join("");
    const terms = [
      detailValue("Compensation", record.compensation),
      detailValue("Minimum", record.minimum),
      detailValue("Maximum", record.maximum),
    ].join("");
    const placement = tierCategory(record) || "Tier details";
    const recordStatus = record.status && record.status !== "Active" ? status(record.status) : "";
    return `<article class="lender-tier-card${record.id === selectedId ? " current" : ""}">
      <header><div><span>Tier category</span><h4>${escapeHtml(placement)}</h4></div><div class="lender-tier-card-actions">${recordStatus}${state.user.role === "admin" ? `<button type="button" data-action="edit-placement" data-id="${record.id}" aria-label="Edit ${escapeHtml(placement)} details"><span class="material-symbols-rounded" aria-hidden="true">edit</span></button>` : ""}</div></header>
      <dl class="lender-detail-values lender-detail-values-compact">${terms}</dl>
      <div class="lender-tier-fees"><strong>Fees</strong><dl class="lender-detail-values lender-detail-values-compact">${fees}</dl></div>
      <div class="lender-detail-programs">${record.programs?.length ? chips(record.programs) : '<span class="lender-detail-missing">Not provided</span>'}</div>
      <p>${record.notes ? escapeHtml(record.notes) : '<span class="lender-detail-missing">Not provided</span>'}</p>
    </article>`;
  }

  function displayRecordDate(value) {
    if (!value) return "";
    const date = new Date(value.includes("T") ? value : `${value.replace(" ", "T")}Z`);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function openDetail(record) {
    const related = relatedRecords(record);
    const directory = related.find((item) => item.list_type === "directory");
    const profile = directory || related[0] || record;
    detailRecord = profile;
    const tiered = related.filter((item) => item.list_type === "tiered" || tierCategory(item));
    const allPrograms = [...new Set(related.flatMap((item) => item.programs || []))];
    const allStates = allowedStates(related);
    const allTiers = orderedUnique(related.map(tierCategory), state.tierCategories);
    const tierLabel = allTiers.length === 1 ? "1 tier category" : `${allTiers.length} tier categories`;
    const subtitle = ["Complete lender profile", allTiers.length ? tierLabel : ""].filter(Boolean).join(" · ");

    document.getElementById("lenderDetailTitle").textContent = profile.name || record.name;
    document.getElementById("lenderDetailSubtitle").textContent = subtitle;
    document.getElementById("lenderDetailLogo").innerHTML = logoMarkup(profile, "detail");

    const profileValue = (field) => profile[field] || related.find((item) => item[field])?.[field] || "";
    detailPassword = profileValue("portal_password");

    const overview = [
      detailValue("Status", profile.status || "Active"),
      detailValue("Tier", allTiers, { type: "list", wide: true }),
      detailValue("NMLS", profileValue("nmls")),
      detailValue("Last updated", displayRecordDate(profile.updated_at)),
    ].join("");
    const terms = [
      detailValue("Compensation", record.compensation),
      detailValue("Minimum", record.minimum),
      detailValue("Maximum", record.maximum),
    ].join("");
    const fees = [
      detailValue("Underwriting fee", record.underwriting_fee),
      detailValue("Tax fee", record.tax_fee),
      detailValue("Flood fee", record.flood_fee),
      detailValue("Document preparation fee", record.doc_draw_fee),
    ].join("");
    const programs = [
      detailValue("Programs", allPrograms, { type: "list", wide: true }),
      detailValue("States", allStates.join(", "), { wide: true }),
    ].join("");
    const contact = [
      detailValue("Contact name", profileValue("contact_name")),
      detailValue("Email", profileValue("email"), { type: "email" }),
      detailValue("Phone", profileValue("phone"), { type: "phone" }),
      detailValue("Website", profileValue("website"), { type: "website" }),
    ].join("");
    const vendorAccess = [
      detailValue("Portal URL", profileValue("portal_url"), { type: "website", wide: true }),
      detailValue("Username", profileValue("portal_username")),
      detailValue("Password", detailPassword, { type: "secret" }),
      detailValue("Account, customer, or sponsor ID", profileValue("portal_account_id"), { wide: true }),
      detailValue("Access instructions", profileValue("portal_access_notes"), { wide: true, multiline: true }),
    ].join("");
    const primaryNotes = profileValue("notes");
    const notes = related
      .filter((item) => item.notes && item.notes !== primaryNotes)
      .map((item) => `<article class="lender-detail-note"><span>${item.list_type === "tiered" ? escapeHtml(tierCategory(item) || "Tier details") : "Lender Directory"}</span><p>${escapeHtml(item.notes)}</p></article>`)
      .join("");
    detailContent.innerHTML = `<div class="lender-detail-grid">
      ${detailSection("Record overview", "domain", `<dl class="lender-detail-values">${overview}</dl>`)}
      ${detailSection("Lending terms", "payments", `<dl class="lender-detail-values">${terms}</dl>`)}
      ${detailSection("Programs & availability", "fact_check", `<dl class="lender-detail-values">${programs}</dl>`)}
      ${detailSection("Fees", "receipt_long", `<dl class="lender-detail-values">${fees}</dl>`)}
      ${detailSection("Contact information", "contact_phone", `<dl class="lender-detail-values">${contact}</dl>`)}
      ${detailSection("Vendor login", "key", `<dl class="lender-detail-values">${vendorAccess}</dl>`)}
      ${detailSection("Notes", "sticky_note_2", `<dl class="lender-detail-values">${detailValue("Notes", primaryNotes, { wide: true, multiline: true })}</dl>`, "lender-detail-wide")}
      ${detailSection("Tier details", "price_check", tiered.length ? `<div class="lender-tier-grid">${tiered.map((item) => tierPlacement(item, profile.id)).join("")}</div>` : '<p class="lender-detail-empty">No tier details are currently listed.</p>', "lender-detail-wide")}
      ${detailSection("Additional notes from related records", "text_snippet", notes ? `<div class="lender-detail-notes">${notes}</div>` : '<p class="lender-detail-empty">No additional related notes are currently listed.</p>', "lender-detail-wide")}
    </div>`;

    document.getElementById("lenderDetailEdit").hidden = state.user.role !== "admin";
    detailContent.scrollTop = 0;
    detailDialog.showModal();
    requestAnimationFrame(() => { detailContent.scrollTop = 0; });
  }

  function valueForSort(record, key) {
    if (key === "fees") return [record.underwriting_fee, record.tax_fee, record.flood_fee, record.doc_draw_fee].join(" ");
    if (Array.isArray(record[key])) return record[key].join(" ");
    const raw = String(record[key] || "");
    const number = Number(raw.replace(/[^0-9.-]/g, ""));
    return raw && Number.isFinite(number) && /\d/.test(raw) ? number : raw.toLowerCase();
  }

  function renderCell(record, key) {
    if (key === "name") {
      const source = record.source_file ? `<small>Imported from ${escapeHtml(record.source_file)}</small>` : "";
      return `<div class="lender-name-cell">${logoMarkup(record)}<div class="lender-name"><button type="button" class="lender-name-button" data-action="view" data-id="${record.id}" aria-label="View full details for ${escapeHtml(record.name)}"><strong>${escapeHtml(record.name)}</strong><span>View full details</span></button>${source}</div></div>`;
    }
    if (key === "tiers") return chips(record.tiers);
    if (key === "programs") return chips(record.programs);
    if (key === "contact_name") return contactCell(record);
    if (key === "notes") return record.notes ? escapeHtml(record.notes) : '<span class="lender-muted">Not listed</span>';
    return record[key] ? escapeHtml(record[key]) : '<span class="lender-muted">—</span>';
  }

  function filteredRecords() {
    const query = search.value.trim().toLowerCase();
    const tier = tierFilter.value;
    const program = programFilter.value;
    const records = state.groups.filter((record) => {
      if (tier && !record.tiers.includes(tier)) return false;
      if (program && !record.programs.includes(program)) return false;
      if (!query) return true;
      const haystack = record.records.flatMap((item) => [
        item.name, tierCategory(item), item.compensation, item.minimum, item.maximum,
        item.underwriting_fee, item.tax_fee, item.flood_fee, item.doc_draw_fee,
        ...(item.programs || []), ...allowedStates([item]), item.nmls, item.contact_name,
        item.email, item.phone, item.website, item.notes, item.status,
        item.portal_url, item.portal_username, item.portal_account_id, item.portal_access_notes,
      ]).join(" ").toLowerCase();
      return haystack.includes(query);
    });
    return records.sort((a, b) => {
      const left = valueForSort(a, state.sortKey);
      const right = valueForSort(b, state.sortKey);
      const comparison = typeof left === "number" && typeof right === "number"
        ? left - right
        : String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: "base" });
      return state.sortDirection === "asc" ? comparison : -comparison;
    });
  }

  function renderHead() {
    const table = document.querySelector(".lender-table");
    const displayedColumns = visibleColumns();
    table.dataset.view = "combined";
    table.classList.toggle("is-admin", state.user.role === "admin");
    const actionHead = state.user.role === "admin" ? '<th scope="col" class="lender-actions-column">Actions</th>' : "";
    tableHead.innerHTML = `<tr>${displayedColumns.map((column) => {
      const active = state.sortKey === column.key;
      const direction = active ? state.sortDirection : "none";
      const icon = active ? (state.sortDirection === "asc" ? "arrow_upward" : "arrow_downward") : "unfold_more";
      return `<th scope="col" data-key="${column.key}" aria-sort="${direction === "none" ? "none" : direction === "asc" ? "ascending" : "descending"}"><button type="button" data-sort="${column.key}">${column.label}<span class="material-symbols-rounded" aria-hidden="true">${icon}</span></button></th>`;
    }).join("")}${actionHead}</tr>`;
  }

  function renderRows() {
    const records = filteredRecords();
    const displayedColumns = visibleColumns();
    document.getElementById("lenderResultCount").textContent = records.length.toLocaleString();
    tableBody.innerHTML = records.map((record) => {
      const cells = displayedColumns.map((column) => `<td data-key="${column.key}" data-label="${escapeHtml(column.label)}">${renderCell(record, column.key)}</td>`).join("");
      const actions = state.user.role === "admin" ? `<td class="lender-row-actions" data-label="Actions">
        <button type="button" data-action="edit" data-id="${record.id}" aria-label="Edit ${escapeHtml(record.name)}"><span class="material-symbols-rounded" aria-hidden="true">edit</span></button>
        <button type="button" data-action="delete" data-id="${record.id}" aria-label="Delete ${escapeHtml(record.name)}"><span class="material-symbols-rounded" aria-hidden="true">delete</span></button>
      </td>` : "";
      return `<tr>${cells}${actions}</tr>`;
    }).join("");
    renderLogoGallery(records);
    const noResults = records.length === 0;
    tableShell.hidden = state.view !== "list" || noResults;
    logoGallery.hidden = state.view !== "logos" || noResults;
    empty.hidden = !noResults;
  }

  function renderLogoGallery(records) {
    const alphabetized = [...records].sort((left, right) => left.name.localeCompare(right.name, undefined, { sensitivity: "base" }));
    logoGallery.innerHTML = alphabetized.map((record) => `<button class="lender-logo-card" type="button" data-action="view" data-id="${record.id}" aria-label="View full details for ${escapeHtml(record.name)}" title="${escapeHtml(record.name)}">
      ${logoMarkup(record, "gallery")}
      <strong class="lender-logo-name">${escapeHtml(record.name)}</strong>
      <span class="sr-only">View full details for ${escapeHtml(record.name)}</span>
    </button>`).join("");
  }

  function fillSelect(select, values, label) {
    const current = select.value;
    select.innerHTML = `<option value="">All ${label}</option>` + values.map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("");
    select.value = values.includes(current) ? current : "";
    select.disabled = values.length === 0;
  }

  function renderFilters() {
    const unique = (values) => orderedUnique(values);
    fillSelect(tierFilter, state.tierCategories, "tiers");
    fillSelect(programFilter, unique(state.groups.flatMap((record) => record.programs || [])), "programs");
  }

  function render() {
    buildGroups();
    document.getElementById("lenderTotalCount").textContent = state.groups.length.toLocaleString();
    let summaryDetail = "";
    if (state.sourceUpdated) {
      const date = new Date(`${state.sourceUpdated}T12:00:00`);
      summaryDetail = `Source updated ${date.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}`;
    }
    document.getElementById("lenderSummaryDetail").textContent = summaryDetail;
    renderFilters();
    renderHead();
    renderRows();
    document.getElementById("lenderViewDescription").textContent = state.view === "logos"
      ? "Select a lender logo to view its complete details."
      : "One directory combining lender profiles and tier information.";
  }

  function showUser() {
    document.getElementById("lenderSignedInAs").textContent = state.user.name;
    const badge = document.getElementById("lenderRoleBadge");
    badge.textContent = state.user.role === "admin" ? "Administrator" : "Read only";
    badge.classList.toggle("admin", state.user.role === "admin");
    document.querySelectorAll("[data-admin-only]").forEach((element) => { element.hidden = state.user.role !== "admin"; });
  }

  async function loadData() {
    if (isLocalPreview) {
      const user = localSession();
      if (!user) throw new Error("unauthorized");
      const response = await fetch("data/lenders.json");
      const payload = await response.json();
      return {
        ...payload,
        user,
        records: payload.records.map((record, index) => ({ ...record, id: index + 1 })),
      };
    }
    const response = await fetch("/api/lenders", { credentials: "same-origin" });
    if (response.status === 401) throw new Error("unauthorized");
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Unable to load lender information.");
    return payload;
  }

  function formRecord() {
    const value = (id) => document.getElementById(id).value.trim();
    return {
      list_type: value("lenderListType"),
      name: value("lenderName"),
      channel: value("lenderChannel"),
      tier: value("lenderTier"),
      compensation: value("lenderCompensation"),
      minimum: value("lenderMinimum"),
      maximum: value("lenderMaximum"),
      underwriting_fee: value("lenderUnderwritingFee"),
      tax_fee: value("lenderTaxFee"),
      flood_fee: value("lenderFloodFee"),
      doc_draw_fee: value("lenderDocDrawFee"),
      programs: value("lenderPrograms").split(",").map((item) => item.trim()).filter(Boolean),
      states: value("lenderStates").split(",").map((item) => item.trim().toUpperCase()).filter((item) => state.approvedStates.includes(item)),
      nmls: value("lenderNmls"),
      contact_name: value("lenderContactName"),
      email: value("lenderEmail"),
      phone: value("lenderPhone"),
      website: value("lenderWebsite"),
      portal_url: value("lenderPortalUrl"),
      portal_username: value("lenderPortalUsername"),
      portal_password: value("lenderPortalPassword"),
      portal_account_id: value("lenderPortalAccountId"),
      portal_access_notes: value("lenderPortalAccessNotes"),
      notes: value("lenderNotes"),
      status: value("lenderStatus") || "Active",
      source_file: editingRecord?.source_file || "",
      source_row: editingRecord?.source_row || "",
    };
  }

  function setForm(record = {}) {
    const mappings = {
      lenderId: "id", lenderName: "name", lenderListType: "list_type", lenderStatus: "status",
      lenderChannel: "channel", lenderCompensation: "compensation",
      lenderMinimum: "minimum", lenderMaximum: "maximum", lenderUnderwritingFee: "underwriting_fee",
      lenderTaxFee: "tax_fee", lenderFloodFee: "flood_fee", lenderDocDrawFee: "doc_draw_fee",
      lenderNmls: "nmls", lenderContactName: "contact_name", lenderEmail: "email",
      lenderPhone: "phone", lenderWebsite: "website", lenderNotes: "notes",
      lenderPortalUrl: "portal_url", lenderPortalUsername: "portal_username",
      lenderPortalPassword: "portal_password", lenderPortalAccountId: "portal_account_id",
      lenderPortalAccessNotes: "portal_access_notes",
    };
    form.reset();
    Object.entries(mappings).forEach(([id, key]) => {
      document.getElementById(id).value = record[key] ?? (key === "list_type" ? "directory" : "");
    });
    document.getElementById("lenderTier").value = tierCategory(record);
    document.getElementById("lenderPrograms").value = (record.programs || []).join(", ");
    document.getElementById("lenderStates").value = (record.states || []).join(", ");
    document.getElementById("lenderStatus").value = record.status || "Active";
    document.getElementById("lenderPortalPassword").type = "password";
    document.getElementById("lenderPortalPasswordToggle").textContent = "Show";
    formError.hidden = true;
    document.getElementById("lenderDialogTitle").textContent = record.id ? "Edit lender" : "Add lender";
  }

  function openDialog(record) {
    editingRecord = record || null;
    setForm(record);
    dialog.showModal();
    setTimeout(() => document.getElementById("lenderName").focus(), 0);
  }

  async function saveRecord(record, id) {
    if (isLocalPreview) {
      return { ...record, id: id || Date.now(), updated_at: new Date().toISOString() };
    }
    const response = await fetch(id ? `/api/lenders/${id}` : "/api/lenders", {
      method: id ? "PUT" : "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(record),
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "Unable to save lender.");
    return payload.record;
  }

  async function deleteRecord(record) {
    const records = relatedRecords(record);
    if (!window.confirm(`Delete ${record.name} and all of its tier details? This cannot be undone.`)) return;
    if (!isLocalPreview) {
      for (const item of records) {
        const response = await fetch(`/api/lenders/${item.id}`, { method: "DELETE", credentials: "same-origin" });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Unable to delete lender.");
      }
    }
    const ids = new Set(records.map((item) => item.id));
    state.records = state.records.filter((item) => !ids.has(item.id));
    render();
  }

  [search, tierFilter, programFilter].forEach((control) => {
    control.addEventListener(control === search ? "input" : "change", renderRows);
  });
  clearFilters.addEventListener("click", () => {
    search.value = "";
    tierFilter.value = "";
    programFilter.value = "";
    renderRows();
  });
  tableHead.addEventListener("click", (event) => {
    const button = event.target.closest("[data-sort]");
    if (!button) return;
    if (state.sortKey === button.dataset.sort) state.sortDirection = state.sortDirection === "asc" ? "desc" : "asc";
    else {
      state.sortKey = button.dataset.sort;
      state.sortDirection = "asc";
    }
    renderHead();
    renderRows();
  });
  tableBody.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const record = state.groups.find((item) => item.id === Number(button.dataset.id));
    if (!record) return;
    if (button.dataset.action === "view") openDetail(record);
    if (button.dataset.action === "edit") openDialog(record);
    if (button.dataset.action === "delete") {
      try { await deleteRecord(record); } catch (requestError) { window.alert(requestError.message); }
    }
  });
  logoGallery.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action='view']");
    if (!button) return;
    const record = state.groups.find((item) => item.id === Number(button.dataset.id));
    if (record) openDetail(record);
  });
  viewTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.view = tab.dataset.lenderView;
      viewTabs.forEach((button) => {
        const active = button === tab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
      });
      render();
    });
  });
  addButton.addEventListener("click", () => openDialog());
  document.getElementById("lenderDetailClose").addEventListener("click", () => detailDialog.close());
  document.getElementById("lenderDetailCloseBottom").addEventListener("click", () => detailDialog.close());
  document.getElementById("lenderDetailEdit").addEventListener("click", () => {
    if (!detailRecord || state.user.role !== "admin") return;
    const record = detailRecord;
    detailDialog.close();
    openDialog(record);
  });
  detailDialog.addEventListener("click", (event) => {
    const placementEdit = event.target.closest("[data-action='edit-placement']");
    if (placementEdit && state.user.role === "admin") {
      const record = state.records.find((item) => item.id === Number(placementEdit.dataset.id));
      if (record) {
        detailDialog.close();
        openDialog(record);
      }
      return;
    }
    const passwordToggle = event.target.closest("[data-action='toggle-password']");
    if (passwordToggle) {
      const output = document.getElementById("lenderPasswordValue");
      const showing = passwordToggle.getAttribute("aria-pressed") === "true";
      passwordToggle.setAttribute("aria-pressed", String(!showing));
      passwordToggle.textContent = showing ? "Show" : "Hide";
      output.textContent = showing ? "••••••••••" : detailPassword;
      return;
    }
    if (event.target === detailDialog) detailDialog.close();
  });
  detailDialog.addEventListener("close", () => {
    detailPassword = "";
    detailRecord = null;
    detailContent.innerHTML = "";
  });
  document.getElementById("lenderPortalPasswordToggle").addEventListener("click", (event) => {
    const input = document.getElementById("lenderPortalPassword");
    const showing = input.type === "text";
    input.type = showing ? "password" : "text";
    event.currentTarget.textContent = showing ? "Show" : "Hide";
  });
  document.getElementById("lenderDialogClose").addEventListener("click", () => dialog.close());
  document.getElementById("lenderCancel").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = form.querySelector("button[type='submit']");
    const id = Number(document.getElementById("lenderId").value) || null;
    submit.disabled = true;
    formError.hidden = true;
    try {
      const saved = await saveRecord(formRecord(), id);
      if (id) state.records = state.records.map((item) => item.id === id ? saved : item);
      else state.records.push(saved);
      dialog.close();
      render();
    } catch (requestError) {
      formError.textContent = requestError.message || "Unable to save lender.";
      formError.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });
  document.getElementById("lenderLogout").addEventListener("click", async () => {
    if (isLocalPreview) {
      sessionStorage.removeItem(storageKey);
    } else {
      await fetch("/api/session", { method: "DELETE", credentials: "same-origin" }).catch(() => {});
    }
    window.location.href = "company-login.html";
  });

  loadData().then((payload) => {
    state.records = payload.records || [];
    state.notices = payload.notices || [];
    state.sourceUpdated = payload.source_updated || "";
    state.approvedStates = payload.approved_states?.length ? payload.approved_states : defaultApprovedStates;
    state.tierCategories = payload.tier_categories?.length ? payload.tier_categories : defaultTierCategories;
    state.logoMap = Object.fromEntries(Object.entries(payload.logo_map || {}).map(([name, path]) => [lenderIdentity(name), path]));
    state.user = payload.user;
    showUser();
    document.getElementById("lenderNoticeList").innerHTML = state.notices.map((notice) => `<li>${escapeHtml(notice)}</li>`).join("");
    document.getElementById("lenderNotices").hidden = state.notices.length === 0;
    loading.hidden = true;
    app.hidden = false;
    render();
  }).catch((requestError) => {
    if (requestError.message === "unauthorized") {
      window.location.href = "company-login.html";
      return;
    }
    loading.innerHTML = `<span class="material-symbols-rounded" aria-hidden="true">error</span><p>${escapeHtml(requestError.message || "Unable to load lender information.")}</p>`;
  });
})();
