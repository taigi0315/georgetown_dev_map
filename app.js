(() => {
  "use strict";
  const data = globalThis.georgetown;
  const { categories, statuses } = data;
  const $ = (id) => document.getElementById(id);
  const glyphs = {
    road: '<path d="M7 3 4 21M17 3l3 18M12 4v3m0 3v3m0 3v3"/>',
    food: '<path d="M4 3v6a3 3 0 0 0 6 0V3M7 3v18M19 3c-3 2-4 5-4 9h4m0-9v18"/>',
    school: '<path d="m2 10 10-5 10 5-10 5zm4 2v5c3 3 9 3 12 0v-5m4-2v7"/>',
    bag: '<path d="M4 8h16l1 13H3zm4 1V6a4 4 0 0 1 8 0v3"/>',
    park: '<path d="m12 3-5 7h3l-5 7h14l-5-7h3zm0 14v4"/>',
    building: '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 11h1m4 0h1m-6 4h1m4 0h1m-4 6v-3h2v3"/>',
    bus: '<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 11h16M7 19v2m10-2v2M8 15h1m6 0h1"/>',
    house: '<path d="m3 11 9-8 9 8M5 10v11h14V10m-9 11v-6h4v6"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h1m-1 6h1m-1 6h1"/>',
    search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
    target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    layers: '<path d="m3 9 9-5 9 5-9 5zm0 4 9 5 9-5m-18 4 9 5 9-5"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>'
  };
  const icon = (name) => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + glyphs[name] + '</svg>';
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const formatDate = (day) => new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC"
  }).format(new Date(day + "T12:00:00Z"));
  const normalize = (value) => value.toLowerCase().normalize("NFKD").replace(/[‘’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const radians = Math.PI / 180;
  const nearRadius = 3;
  const milesBetween = (first, second) => {
    const dLat = (second[0] - first[0]) * radians;
    const dLon = (second[1] - first[1]) * radians;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(first[0] * radians) * Math.cos(second[0] * radians) * Math.sin(dLon / 2) ** 2;
    return 3958.76 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  const cutoff = new Date(Math.max(Date.now(), Date.parse(data.reviewed)));
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  const cutoffDay = cutoff.toISOString().slice(0, 10);
  const projects = data.projects.filter((project) => {
    // Month-only completion dates remain eligible through the last possible day of that month.
    const lastPossibleDay = project.completed?.length === 7 ? project.completed + "-31" : project.completed;
    return project.status !== "complete" || lastPossibleDay >= cutoffDay;
  }).map((project) => ({
    ...project,
    miles: milesBetween(data.reference, project.point),
    searchText: normalize([project.name, project.where, project.area, project.summary, project.timing, categories[project.category].label, statuses[project.status].label].join(" "))
  }));
  const state = { near: false, list: false, matches: [] };
  const statusesHtml = (status) => {
    const meta = statuses[status];
    return '<span class="status-pill" style="--status:' + meta.color + '"><span class="status-dot"></span>' + meta.short + '</span>';
  };
  const categoryIcon = (category) => '<span class="category-icon" style="--category:' + category.color + '">' + icon(category.icon) + '</span>';
  const externalLink = ([label, href]) => '<a href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(label) + '</a>';

  document.querySelectorAll("[data-icon]").forEach((node) => { node.innerHTML = icon(node.dataset.icon); });
  $("review-date").textContent = formatDate(data.reviewed);
  $("review-date").dateTime = data.reviewed;
  $("source-directory").innerHTML = data.sources.map((source) => "<li>" + externalLink(source) + "</li>").join("");
  Object.entries(categories).forEach(([key, value]) => $("category").add(new Option(value.label, key)));
  Object.entries(statuses).forEach(([key, value]) => $("status").add(new Option(value.label, key)));
  data.areas.forEach((area) => $("area").add(new Option(area, area)));
  $("legend-items").innerHTML = Object.values(categories).map((category) =>
    '<span class="legend-entry" style="--category:' + category.color + '">' + icon(category.icon) + category.label + '</span>'
  ).join("") + '<span class="legend-entry"><span class="status-dot" style="--status:#436a29"></span> Williams Dr H‑E‑B</span>';
  $("overview").innerHTML = Object.entries(statuses).map(([key, value]) =>
    '<button class="stat" type="button" data-status="' + key + '" aria-pressed="false" title="' + value.description + '"><b>' +
    projects.filter((project) => project.status === key).length + '</b><span class="stat-text"><span class="status-dot" style="--status:' +
    value.color + '"></span>' + value.short + '</span></button>'
  ).join("");

  function resultCard(project) {
    return '<button type="button" class="project-card" data-project="' + project.id + '">' + categoryIcon(categories[project.category]) +
      '<span><span class="project-name">' + escapeHtml(project.name) + '</span><span class="card-meta">' +
      statusesHtml(project.status) + '<span>' + escapeHtml(project.timing) + '</span></span><span class="card-where">' +
      escapeHtml(project.where) + ' · ' + (project.miles < 0.1 ? '<span>&lt;0.1</span>' : project.miles.toFixed(1)) + ' mi</span></span></button>';
  }

  function refresh({ reframe = true } = {}) {
    const terms = normalize($("search").value).split(" ").filter(Boolean);
    const category = $("category").value;
    const status = $("status").value;
    const area = $("area").value;
    const sort = $("sort").value;
    const ordering = {
      recent: (a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name),
      near: (a, b) => a.miles - b.miles || a.name.localeCompare(b.name),
      name: (a, b) => a.name.localeCompare(b.name)
    };
    state.matches = projects.filter((item) =>
      (!category || item.category === category) && (!status || item.status === status) && (!area || item.area === area) &&
      (!state.near || item.miles <= nearRadius) && terms.every((term) => item.searchText.includes(term))
    ).sort(ordering[sort]);
    const count = state.matches.length;
    $("result-count").textContent = count + (count === 1 ? " project" : " projects");
    $("result-context").textContent = state.near ? "Within 3 mi of Williams Dr H‑E‑B" : "Distance from Williams Dr H‑E‑B";
    $("near").setAttribute("aria-pressed", state.near);
    $("overview").querySelectorAll("[data-status]").forEach((button) => button.setAttribute("aria-pressed", button.dataset.status === status));
    $("results").innerHTML = count ? state.matches.map(resultCard).join("") :
      '<div class="empty"><p><strong>No matching projects</strong></p><p>Try a broader search or reset the filters.</p></div>';
    $("results").scrollTop = 0;
    googleMap.setMatches(state.matches, state.near, reframe);
  }

  const details = $("details");
  let previousFocus;
  let currentGroup = [];
  function openDialog() {
    if (!details.open) {
      previousFocus = document.activeElement;
      details.showModal();
    }
    $("close-details").focus();
  }

  function showProject(project, focusMap = false) {
    currentGroup = [];
    $("detail-category").innerHTML = categoryIcon(categories[project.category]) + categories[project.category].label;
    const place = escapeHtml(project.where);
    const rows = [
      ["Status", statusesHtml(project.status)], ["Timing", escapeHtml(project.timing)],
      ["Location", place], ["Distance from H‑E‑B", (project.miles < 0.1 ? "&lt;0.1" : project.miles.toFixed(1)) + " mi"]
    ];
    $("detail-content").innerHTML = '<h2 id="detail-title">' + escapeHtml(project.name) + '</h2><dl class="detail-meta">' +
      rows.map(([label, value]) => "<div><dt>" + label + "</dt><dd>" + value + "</dd></div>").join("") +
      '</dl><div class="detail-text"><h3>What’s changing</h3><p>' + escapeHtml(project.summary) +
      '</p><h3>What it means nearby</h3><p>' + escapeHtml(project.impact) +
      '</p><h3>Sources</h3><ul>' + project.sources.map((source) => "<li>" + externalLink(source) + "</li>").join("") +
      '</ul></div><p class="detail-precision">' + escapeHtml(project.evidence) + ' · ' + escapeHtml(project.precision || "Approximate pin") +
      '</p><div class="detail-actions"><button id="show-project-map" type="button">Show on map</button><button id="copy-project" type="button">Copy project link</button><span class="share-confirm" id="share-confirm" role="status"></span></div>';
    if (focusMap || !state.list) googleMap.select(project);
    $("show-project-map").addEventListener("click", () => {
      setView(false);
      googleMap.select(project);
      previousFocus = $("fit");
      details.close();
      $("map").parentElement.scrollIntoView({ block: "nearest" });
    });
    $("copy-project").addEventListener("click", async () => {
      const link = new URL(locationHref());
      link.hash = "project=" + project.id;
      try {
        await navigator.clipboard.writeText(link.href);
        $("share-confirm").textContent = "Link copied";
      } catch {
        const field = document.createElement("input");
        field.value = link.href;
        field.readOnly = true;
        field.setAttribute("aria-label", "Project link");
        $("share-confirm").replaceChildren(field);
        field.select();
      }
    });
    openDialog();
  }
  const locationHref = () => window.location.href;

  function showGroup(group) {
    currentGroup = group;
    $("detail-category").innerHTML = icon("layers") + "Map cluster";
    $("detail-content").innerHTML = '<h2 id="detail-title">Projects here</h2><ul class="group-list">' +
      group.map((item) => '<li><button type="button" data-group-project="' + item.id + '">' + escapeHtml(item.name) + "</button></li>").join("") + "</ul>";
    openDialog();
  }

  $("detail-content").addEventListener("click", (event) => {
    const button = event.target.closest("[data-group-project]");
    const project = currentGroup.find((item) => item.id === button?.dataset.groupProject);
    if (project) showProject(project);
  });
  $("close-details").addEventListener("click", () => details.close());
  details.addEventListener("click", (event) => { if (event.target === details) details.close(); });
  details.addEventListener("close", () => {
    if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    else if (!state.list) $("fit").focus({ preventScroll: true });
  });
  $("results").addEventListener("click", (event) => {
    const button = event.target.closest("[data-project]");
    const project = state.matches.find((item) => item.id === button?.dataset.project);
    if (project) showProject(project, true);
  });

  function setView(list) {
    state.list = list;
    $("show-map").setAttribute("aria-pressed", !list);
    $("show-list").setAttribute("aria-pressed", list);
    $("workspace").classList.toggle("only-list", list);
    $("map").parentElement.hidden = list;
    googleMap.setActive(!list);
  }
  $("show-map").addEventListener("click", () => setView(false));
  $("show-list").addEventListener("click", () => setView(true));
  $("filters").addEventListener("submit", (event) => event.preventDefault());
  ["category", "status", "area"].forEach((id) => $(id).addEventListener("change", () => refresh()));
  $("search").addEventListener("input", () => refresh());
  $("sort").addEventListener("change", () => refresh({ reframe: false }));
  $("clear").addEventListener("click", () => {
    $("filters").reset();
    state.near = false;
    refresh();
  });
  $("near").addEventListener("click", () => {
    state.near = !state.near;
    $("sort").value = state.near ? "near" : "recent";
    refresh();
  });
  $("overview").addEventListener("click", (event) => {
    const button = event.target.closest("[data-status]");
    if (!button) return;
    $("status").value = $("status").value === button.dataset.status ? "" : button.dataset.status;
    refresh();
  });
  const googleMap = georgetownGoogleMap.createMap({
    elements: {
      frame: $("google-embed"), canvas: $("google-canvas"), mode: $("map-mode"),
      location: $("map-location"), openLink: $("open-google-map"), fit: $("fit"), legend: $("map-legend")
    },
    catalog: data,
    markerIcon: icon,
    onSelect: (project) => showProject(project),
    onGroup: showGroup
  });
  refresh();
  googleMap.setActive(true);
  function followProjectLink() {
    if (!window.location.hash.startsWith("#project=")) return;
    const project = projects.find((item) => item.id === window.location.hash.slice(9));
    if (!project) return;
    $("explore").scrollIntoView();
    showProject(project, true);
  }
  window.addEventListener("hashchange", followProjectLink);
  followProjectLink();
})();
