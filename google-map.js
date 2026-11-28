(() => {
  "use strict";
  const city = "Georgetown, TX";
  const reference = "4500 Williams Drive, " + city;
  const minZoom = 0;
  const maxZoom = 19;
  const geo = ([lat, lng]) => ({ lat, lng });

  // Prefer street addresses so Google can locate the property. Planning areas and
  // corridor work use the catalog's explicitly approximate reference point.
  function projectQuery(project) {
    return /^\d+\s+\D/.test(project.where)
      ? project.where.replace(/[‑–]/g, "-") + ", " + city
      : project.point.join(",");
  }

  function googleLink(query) {
    const url = new URL("https://www.google.com/maps/search/");
    url.search = new URLSearchParams({ api: "1", query });
    return url.href;
  }

  function createMap({ elements, catalog, markerIcon, onSelect, onGroup }) {
    const { frame, canvas, mode, location, openLink, fit, legend, zoomIn, zoomOut } = elements;
    let matches = [];
    let focused;
    let near = false;
    let active = false;
    let map;
    let maps;
    let markersApi;
    let referenceMarker;
    let markers = [];
    let renderKey = "";
    let embedZoom;

    const visibleProject = () => focused || (matches.length === 1 ? matches[0] : null);
    const currentEmbedZoom = () => embedZoom ?? (visibleProject() ? 16 : near ? 14 : 12);

    function updateZoomControls() {
      const level = map?.getZoom() ?? currentEmbedZoom();
      zoomIn.disabled = level >= maxZoom;
      zoomOut.disabled = level <= minZoom;
    }

    function updateEmbed(force = false) {
      const project = visibleProject();
      const query = project ? projectQuery(project) : near ? reference : city;
      const label = project ? project.name : near ? "Williams Drive H‑E‑B" : "Georgetown, Texas";
      openLink.href = googleLink(query);
      location.textContent = map && !project ? "Matching project locations" : label;
      updateZoomControls();
      if (map || !active) return;
      const embed = new URL("https://maps.google.com/maps");
      embed.search = new URLSearchParams({ q: query, z: String(currentEmbedZoom()), output: "embed" });
      if (force || frame.getAttribute("src") !== embed.href) frame.src = embed.href;
      frame.title = "Google Maps · " + label;
    }

    function fitProjects(force = false) {
      focused = null;
      embedZoom = undefined;
      updateEmbed(force);
      if (!map || !active) return;
      const points = matches.map((project) => project.point);
      if (!points.length || near) points.push(catalog.reference);
      const [point] = points;
      if (points.every(([lat, lng]) => lat === point[0] && lng === point[1])) {
        map.setCenter(geo(point));
        map.setZoom(16);
        return;
      }
      const bounds = new maps.LatLngBounds();
      points.forEach((position) => bounds.extend(geo(position)));
      map.fitBounds(bounds, 56);
    }

    function select(project) {
      if (focused !== project) embedZoom = undefined;
      focused = project;
      updateEmbed();
      if (map && active) {
        map.panTo(geo(project.point));
        if (map.getZoom() < 15) map.setZoom(15);
      }
    }

    function changeZoom(change) {
      const level = map?.getZoom() ?? currentEmbedZoom();
      const next = Math.min(maxZoom, Math.max(minZoom, level + change));
      if (next === level) return;
      if (map) {
        map.setZoom(next);
        updateZoomControls();
      } else {
        embedZoom = next;
        updateEmbed();
      }
    }

    function makeMarker({ point, title, content, click, zIndex }) {
      const marker = new markersApi.AdvancedMarkerElement({
        position: geo(point), title, map, gmpClickable: Boolean(click), zIndex,
        anchorTop: "-50%"
      });
      marker.append(content);
      if (click) marker.addEventListener("gmp-click", click);
      return marker;
    }

    function drawMarkers() {
      if (!map || !active) return;
      const projection = map.getProjection();
      const zoom = map.getZoom();
      if (!projection || zoom == null) return;
      const key = zoom + ":" + matches.map((project) => project.id).join(",");
      if (key === renderKey) return;
      renderKey = key;
      markers.forEach((marker) => { marker.map = null; });
      const groups = [];
      const scale = 2 ** zoom;
      for (const project of matches) {
        const { x, y } = projection.fromLatLngToPoint(new maps.LatLng(geo(project.point)));
        const group = groups.find((entry) => Math.hypot(x - entry.x, y - entry.y) * scale < 37);
        if (group) group.items.push(project);
        else groups.push({ x, y, items: [project] });
      }
      markers = groups.map(({ items }) => {
        const first = items[0];
        const multi = items.length > 1;
        const content = document.createElement("span");
        content.className = multi ? "google-pin google-cluster" : "google-pin";
        if (multi) content.textContent = items.length;
        else {
          content.style.setProperty("--category", catalog.categories[first.category].color);
          content.innerHTML = markerIcon(catalog.categories[first.category].icon);
        }
        return makeMarker({
          point: first.point, content, zIndex: multi ? 2 : 1,
          title: multi ? items.length + " projects here" : first.name,
          click: () => multi ? onGroup(items) : onSelect(first)
        });
      });
    }

    function showBasic(error = false) {
      embedZoom = map?.getZoom() ?? embedZoom;
      map = null;
      markers.forEach((marker) => { marker.map = null; });
      markers = [];
      if (referenceMarker) referenceMarker.map = null;
      canvas.hidden = true;
      frame.hidden = false;
      legend.hidden = true;
      mode.textContent = error
        ? "Project pins unavailable · select a project to locate it"
        : "Select a project to locate it on the map";
      updateEmbed();
    }

    async function loadPins(config) {
      let loadingTimer;
      let authFailed = false;
      try {
        await new Promise((resolve, reject) => {
          const script = document.createElement("script");
          const url = new URL("https://maps.googleapis.com/maps/api/js");
          url.search = new URLSearchParams({
            key: config.browserKey, v: "weekly", loading: "async", callback: "initGeorgetownGoogleMaps"
          });
          globalThis.initGeorgetownGoogleMaps = resolve;
          globalThis.gm_authFailure = () => {
            authFailed = true;
            reject(new Error("Google Maps authentication failed"));
            showBasic(true);
          };
          script.async = true;
          script.src = url.href;
          script.onerror = reject;
          loadingTimer = setTimeout(() => reject(new Error("Google Maps load timed out")), 12000);
          document.head.append(script);
        });
        maps = globalThis.google.maps;
        const [{ Map }, advanced] = await Promise.all([maps.importLibrary("maps"), maps.importLibrary("marker"), maps.importLibrary("core")]);
        if (authFailed) return;
        markersApi = advanced;
        canvas.hidden = false;
        map = new Map(canvas, {
          mapId: config.mapId, center: geo(catalog.reference), zoom: 12,
          mapTypeControl: false, streetViewControl: false, fullscreenControl: true,
          gestureHandling: "cooperative", clickableIcons: false, zoomControl: false, minZoom, maxZoom
        });
        frame.hidden = true;
        legend.hidden = false;
        mode.textContent = "Select a marker to view project details";
        const content = document.createElement("span");
        content.className = "google-reference";
        referenceMarker = makeMarker({
          point: catalog.reference, content, title: "Williams Drive H‑E‑B distance reference", zIndex: 0
        });
        map.addListener("idle", drawMarkers);
        map.addListener("zoom_changed", updateZoomControls);
        const requestedZoom = embedZoom;
        if (focused) select(focused);
        else fitProjects();
        if (requestedZoom !== undefined) map.setZoom(requestedZoom);
        updateZoomControls();
        drawMarkers();
      } catch {
        showBasic(true);
      } finally {
        clearTimeout(loadingTimer);
      }
    }

    let started = false;
    fit.addEventListener("click", () => fitProjects(true));
    zoomIn.addEventListener("click", () => changeZoom(1));
    zoomOut.addEventListener("click", () => changeZoom(-1));
    return {
      setActive(value) {
        if (active === value) return;
        active = value;
        if (active && !started) {
          started = true;
          const config = globalThis.georgetownMaps;
          showBasic();
          if (config?.browserKey && config?.mapId) loadPins(config);
        } else if (active && map) {
          if (focused) select(focused);
          else fitProjects();
          drawMarkers();
        } else if (active) updateEmbed();
      },
      setMatches(projects, isNear, reframe) {
        matches = projects;
        near = isNear;
        if (reframe) fitProjects();
        else updateEmbed();
        drawMarkers();
      },
      select
    };
  }

  globalThis.georgetownGoogleMap = { createMap, googleLink, projectQuery };
})();
