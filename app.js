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
    backpack: '<rect x="5" y="6" width="14" height="15" rx="3"/><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M8 13h8v5H8z"/>',
    music: '<path d="M9 18V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="17" cy="16" rx="3" ry="2"/>',
    movement: '<circle cx="15" cy="4" r="2"/><path d="m12 9 4 3 4-2M4 10l5-3 4 2-3 5 4 3v4m-4-7-3 4H3"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h1m-1 6h1m-1 6h1"/>',
    search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/>',
    target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>'
  };
  const icon = (name) => '<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + glyphs[name] + '</svg>';
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
  const formatDate = (day) => new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: "UTC"
  }).format(new Date(day + "T12:00:00Z"));
  const normalize = (value) => value.toLowerCase().normalize("NFKD").replace(/\bafter[\s-]*school\b/g, "afterschool").replace(/[‘’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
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
  const localDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Chicago", dateStyle: "short" }).format(new Date(Date.now()));
  const projects = data.projects.filter((project) => {
    if (project.ends && project.ends < localDay) return false;
    // Month-only completion dates remain eligible through the last possible day of that month.
    const lastPossibleDay = project.completed?.length === 7 ? project.completed + "-31" : project.completed;
    return project.status !== "complete" || lastPossibleDay >= cutoffDay;
  }).map((project) => ({
    ...project,
    miles: milesBetween(data.reference, project.point),
    searchText: normalize([project.name, project.where, project.area, project.summary, project.impact, project.timing, categories[project.category].label, statuses[project.status].label].join(" "))
  }));
  const filterOptions = {
    category: Object.fromEntries(Object.entries(categories).map(([key, value]) => [key, value.label])),
    status: Object.fromEntries(Object.entries(statuses).map(([key, value]) => [key, value.short])),
    area: Object.fromEntries(data.areas.map((area) => [area, area]))
  };
  const state = { near: false, list: false, matches: [], filters: {}, expanded: null, cluster: [] };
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
  Object.entries(filterOptions).forEach(([dimension, options]) => {
    $(dimension).innerHTML = [["", "All"], ...Object.entries(options)].map(([value, label]) =>
      '<button type="button" data-filter-value="' + escapeHtml(value) + '">' + escapeHtml(label) + '</button>'
    ).join("");
  });
  $("legend-items").innerHTML = Object.values(categories).map((category) =>
    '<span class="legend-entry" style="--category:' + category.color + '">' + icon(category.icon) + category.label + '</span>'
  ).join("") + '<span class="legend-entry"><span class="status-dot" style="--status:#436a29"></span> Williams Dr H‑E‑B</span>';
  $("overview").innerHTML = Object.entries(statuses).map(([key, value]) =>
    '<button class="stat" type="button" data-status="' + key + '" aria-pressed="false" title="' + value.description + '"><b>' +
    projects.filter((project) => project.status === key).length + '</b><span class="stat-text"><span class="status-dot" style="--status:' +
    value.color + '"></span>' + value.short + '</span></button>'
  ).join("");

  function projectDetails(project) {
    const activity = project.status === "recurring" || project.status === "scheduled";
    return '<p class="detail-category">' + escapeHtml(categories[project.category].label) + '</p>' +
      '<div class="detail-text"><h3>' + (activity ? "What to expect" : "What’s changing") + '</h3><p>' + escapeHtml(project.summary) +
      '</p><h3>' + (activity ? "Good to know" : "What it means nearby") + '</h3><p>' + escapeHtml(project.impact) +
      '</p><h3>Sources</h3><ul>' + project.sources.map((source) => "<li>" + externalLink(source) + "</li>").join("") +
      '</ul></div><p class="detail-precision">' + escapeHtml(project.evidence) + ' · ' + escapeHtml(project.precision || "Approximate pin") +
      '</p><div class="detail-actions"><button type="button" data-project-action="map">Show on map</button>' +
      '<button type="button" data-project-action="copy">Copy project link</button><span class="share-confirm" role="status"></span></div>';
  }

  function resultCard(project) {
    const expanded = state.expanded === project;
    return '<article class="project-entry"><button type="button" class="project-card" id="card-' + project.id +
      '" data-project="' + project.id + '" aria-expanded="' + expanded + '" aria-controls="details-' + project.id + '">' +
      categoryIcon(categories[project.category]) + '<span><span class="project-name">' + escapeHtml(project.name) +
      '</span><span class="card-meta">' + statusesHtml(project.status) + '<span>' + escapeHtml(project.timing) +
      '</span></span><span class="card-where">' + escapeHtml(project.where) + ' · ' +
      (project.miles < 0.1 ? '&lt;0.1' : project.miles.toFixed(1)) + ' mi</span></span>' + icon("chevron") + '</button>' +
      '<div class="project-details" id="details-' + project.id + '"' + (expanded ? "" : " hidden") + '>' +
      (expanded ? projectDetails(project) : "") + '</div></article>';
  }

  function updateFilterControls() {
    $("list-filters").querySelectorAll("[data-filter-view]").forEach((button) => {
      const dimension = button.dataset.filterView;
      const selected = state.filters[dimension];
      button.dataset.filtered = Boolean(selected);
      button.setAttribute("aria-label", button.textContent + (selected ? ", " + filterOptions[dimension][selected] + " selected" : ""));
      $(dimension).querySelectorAll("[data-filter-value]").forEach((choice) =>
        choice.setAttribute("aria-pressed", choice.dataset.filterValue === (selected || ""))
      );
    });
    $("overview").querySelectorAll("[data-status]").forEach((button) =>
      button.setAttribute("aria-pressed", button.dataset.status === state.filters.status)
    );
  }

  function refresh({ reframe = true } = {}) {
    const terms = normalize($("search").value).split(" ").filter(Boolean);
    const { category, status, area } = state.filters;
    const sort = $("sort").value;
    const upcomingOnly = category === "events" || status === "scheduled";
    const ordering = {
      recent: upcomingOnly
        ? (a, b) => a.starts.localeCompare(b.starts) || a.name.localeCompare(b.name)
        : (a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name),
      near: (a, b) => a.miles - b.miles || a.name.localeCompare(b.name),
      name: (a, b) => a.name.localeCompare(b.name)
    };
    $("sort").options[0].textContent = upcomingOnly ? "Soonest first" : "Latest updates";
    state.matches = projects.filter((item) =>
      (!category || item.category === category) && (!status || item.status === status) && (!area || item.area === area) &&
      (!state.near || item.miles <= nearRadius) && terms.every((term) => item.searchText.includes(term))
    ).sort(ordering[sort]);
    if (!state.matches.includes(state.expanded)) state.expanded = null;
    closeCluster();
    const count = state.matches.length;
    $("result-count").textContent = count + (count === 1 ? " listing" : " listings");
    $("result-context").textContent = state.near ? "Within 3 mi of Williams Dr H-E-B" : "Distance from Williams Dr H-E-B";
    $("near").setAttribute("aria-pressed", state.near);
    updateFilterControls();
    $("results").innerHTML = count ? state.matches.map(resultCard).join("") :
      '<div class="empty"><p><strong>No matching listings</strong></p><p>Try a broader search or reset the filters.</p></div>';
    $("results").scrollTop = 0;
    if (state.expanded) revealCard(state.expanded);
    googleMap.setMatches(state.matches, state.near, reframe && !state.expanded);
  }

  function updateCard(project, expanded) {
    const card = $("card-" + project.id);
    const details = $("details-" + project.id);
    card.setAttribute("aria-expanded", expanded);
    details.hidden = !expanded;
    details.innerHTML = expanded ? projectDetails(project) : "";
  }

  function revealCard(project) {
    const card = $("card-" + project.id);
    const results = $("results");
    const top = card.getBoundingClientRect().top - results.getBoundingClientRect().top;
    const previewHeight = Math.min(card.offsetHeight + 100, results.clientHeight);
    if (top < 0 || top + previewHeight > results.clientHeight) results.scrollTop += top;
  }

  function openProject(project) {
    if (state.expanded !== project) {
      if (state.expanded) updateCard(state.expanded, false);
      state.expanded = project;
      updateCard(project, true);
    }
    closeCluster();
    googleMap.select(project);
    revealCard(project);
  }

  function closeProject() {
    updateCard(state.expanded, false);
    state.expanded = null;
  }

  function closeCluster() {
    state.cluster = [];
    $("cluster-panel").hidden = true;
  }

  function showGroup(group) {
    state.cluster = group;
    $("cluster-projects").innerHTML = group.map((item) =>
      '<li><button type="button" data-group-project="' + item.id + '">' + escapeHtml(item.name) + '</button></li>'
    ).join("");
    $("cluster-panel").hidden = false;
    $("close-cluster").focus({ preventScroll: true });
  }

  $("close-cluster").addEventListener("click", () => {
    closeCluster();
    $("fit").focus({ preventScroll: true });
  });
  $("cluster-projects").addEventListener("click", (event) => {
    const button = event.target.closest("[data-group-project]");
    const project = state.cluster.find((item) => item.id === button?.dataset.groupProject);
    if (!project) return;
    openProject(project);
    $("card-" + project.id).focus({ preventScroll: true });
  });

  async function copyProjectLink(project, feedback) {
    const link = new URL(window.location.href);
    link.hash = "project=" + project.id;
    try {
      await navigator.clipboard.writeText(link.href);
      feedback.textContent = "Link copied";
    } catch {
      if (!feedback.isConnected) return;
      const field = document.createElement("input");
      field.value = link.href;
      field.readOnly = true;
      field.setAttribute("aria-label", "Project link");
      feedback.replaceChildren(field);
      field.select();
    }
  }

  $("results").addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-project]");
    if (toggle) {
      const project = state.matches.find((item) => item.id === toggle.dataset.project);
      if (project === state.expanded) closeProject();
      else if (project) openProject(project);
      return;
    }
    const action = event.target.closest("[data-project-action]");
    const project = state.expanded;
    if (!action || !project) return;
    if (action.dataset.projectAction === "map") {
      googleMap.select(project);
      setView(false);
      $("map").parentElement.scrollIntoView({ block: "nearest" });
      $("fit").focus({ preventScroll: true });
    } else {
      const feedback = $("details-" + project.id).querySelector(".share-confirm");
      return copyProjectLink(project, feedback);
    }
  });
  $("results").addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !state.expanded) return;
    const card = $("card-" + state.expanded.id);
    event.preventDefault();
    closeProject();
    card.focus({ preventScroll: true });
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
  $("list-filters").addEventListener("click", (event) => {
    const tab = event.target.closest("[data-filter-view]");
    if (tab) {
      $("list-filters").querySelectorAll("[data-filter-view]").forEach((button) => {
        const selected = button === tab;
        button.setAttribute("aria-pressed", selected);
        $(button.dataset.filterView).hidden = !selected;
      });
      return;
    }
    const choice = event.target.closest("[data-filter-value]");
    if (choice) toggleFilter(choice.parentElement.id, choice.dataset.filterValue);
  });
  function toggleFilter(dimension, value) {
    state.filters[dimension] = state.filters[dimension] === value ? "" : value;
    refresh();
  }
  $("search").addEventListener("input", () => refresh());
  $("sort").addEventListener("change", () => refresh({ reframe: false }));
  function resetFilters() {
    $("filters").reset();
    state.filters = {};
    state.near = false;
    refresh();
  }
  $("clear").addEventListener("click", resetFilters);
  $("near").addEventListener("click", () => {
    state.near = !state.near;
    $("sort").value = state.near ? "near" : "recent";
    refresh();
  });
  $("overview").addEventListener("click", (event) => {
    const button = event.target.closest("[data-status]");
    if (button) toggleFilter("status", button.dataset.status);
  });
  const googleMap = georgetownGoogleMap.createMap({
    elements: {
      frame: $("google-embed"), canvas: $("google-canvas"), mode: $("map-mode"),
      location: $("map-location"), openLink: $("open-google-map"), fit: $("fit"), legend: $("map-legend"),
      zoomIn: $("zoom-in"), zoomOut: $("zoom-out")
    },
    catalog: data,
    markerIcon: icon,
    onSelect: (project) => {
      openProject(project);
      $("card-" + project.id).focus({ preventScroll: true });
    },
    onGroup: showGroup
  });
  refresh();
  googleMap.setActive(true);
  function followProjectLink() {
    if (!window.location.hash.startsWith("#project=")) return;
    const project = projects.find((item) => item.id === window.location.hash.slice(9));
    if (!project) return;
    if (!state.matches.includes(project)) resetFilters();
    $("explore").scrollIntoView();
    openProject(project);
  }
  window.addEventListener("hashchange", followProjectLink);
  followProjectLink();
})();
