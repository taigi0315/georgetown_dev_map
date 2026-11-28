const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

// Exercise the application and its event wiring with a DOM test double.
// Browser rendering and the live Google services need a real browser.
function start(width, date = "2026-11-28T08:00:00Z", hash = "", configured = false) {
  class Element {
    constructor() {
      this.listeners = {};
      this.attributes = {};
      this.children = [];
      this.dataset = {};
      this.style = { setProperty() {} };
      this.classList = { add() {}, remove() {}, toggle() {} };
      this.clientWidth = width;
      this.clientHeight = width > 750 ? 603 : 375;
      this.value = "";
      this.hidden = false;
      this.isConnected = true;
      this.innerHTML = "";
    }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    getAttribute(key) { return this[key] ?? this.attributes[key] ?? null; }
    add(option) { this.children.push(option); }
    append(child) { this.children.push(child); }
    querySelectorAll() { return []; }
    remove() {}
    addEventListener(event, handler) { this.listeners[event] = handler; }
    emit(event, target = this, options = {}) {
      return this.listeners[event]?.({ target, preventDefault() {}, ...options });
    }
    getBoundingClientRect() { return { top: 0, left: 0 }; }
    setPointerCapture() {}
    click() { this.emit("click"); }
    focus() { document.activeElement = this; }
    scrollIntoView() {}
    close() { this.open = false; this.emit("close"); }
    showModal() { this.open = true; }
    reset() {
      for (const key of ["search", "category", "status", "area"]) nodes[key].value = "";
      nodes.sort.value = "recent";
    }
  }
  const nodes = Object.fromEntries([...read("index.html").matchAll(/\bid="([^"]+)"/g)].map((match) => [match[1], new Element()]));
  nodes["copy-project"] = new Element();
  nodes["show-project-map"] = new Element();
  nodes["share-confirm"] = new Element();
  nodes.map.parentElement = new Element();
  nodes.sort.value = "recent";
  const document = {
    getElementById: (id) => nodes[id], querySelectorAll: () => [], activeElement: null,
    createElement: () => new Element(), head: new Element()
  };
  const location = new URL("https://example.com/georgetown_manual/development-map/" + hash);
  const window = { innerWidth: width, location, addEventListener() {} };
  const clipboard = [];
  const mapInstances = [];
  const markers = [];
  class MockMap {
    constructor(_canvas, options) {
      this.options = options;
      this.zoom = options.zoom;
      mapInstances.push(this);
    }
    setCenter(position) { this.center = position; }
    panTo(position) { this.setCenter(position); }
    getZoom() { return this.zoom; }
    setZoom(zoom) { this.zoom = zoom; }
    fitBounds(bounds) { this.bounds = bounds.points; }
    getProjection() { return { fromLatLngToPoint: ({ lat, lng }) => ({ x: lng, y: lat }) }; }
    addListener() {}
  }
  class AdvancedMarkerElement extends Element {
    constructor(options) {
      super();
      Object.assign(this, options);
      markers.push(this);
    }
  }
  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [date])); }
    static now() { return Date.parse(date); }
  }
  const context = vm.createContext({
    window, document, URL, URLSearchParams, Date: Clock, setTimeout, clearTimeout,
    Option: class { constructor(label, value) { Object.assign(this, { label, value }); } },
    navigator: { clipboard: { async writeText(value) { clipboard.push(value); } } }
  });
  for (const file of ["data.js", "maps-config.js", "google-map.js"]) new vm.Script(read(file), { filename: file }).runInContext(context);
  if (configured) {
    context.georgetownMaps = { browserKey: "test-browser-key", mapId: "test-map-id" };
    context.google = { maps: {
      importLibrary: async (library) => ({
        maps: { Map: MockMap }, marker: { AdvancedMarkerElement }, core: {}
      })[library],
      LatLng: class { constructor(point) { Object.assign(this, point); } },
      LatLngBounds: class { points = []; extend(point) { this.points.push(point); } }
    } };
  }
  new vm.Script(read("app.js"), { filename: "app.js" }).runInContext(context);
  if (configured) {
    assert.equal(new URL(document.head.children[0].src).hostname, "maps.googleapis.com");
    context.initGeorgetownGoogleMaps();
  } else assert.equal(document.head.children.length, 0);
  return { nodes, clipboard, catalog: context.georgetown.projects, mapInstances, markers, context };
}

async function run() {
  const { nodes, clipboard, catalog } = start(920);
  const count = () => Number.parseInt(nodes["result-count"].textContent, 10);
  const query = () => new URL(nodes["google-embed"].src).searchParams.get("q");
  const filter = (id, value) => {
    nodes[id].value = value;
    nodes[id].emit(id === "search" ? "input" : "change");
  };
  const target = (dataset) => ({ closest: () => ({ dataset }) });
  assert.equal(count(), catalog.length);
  assert.equal(new URL(nodes["google-embed"].src).hostname, "maps.google.com");
  assert.equal(query(), "Georgetown, TX");
  assert.ok(nodes["google-canvas"].hidden);
  filter("search", "williams");
  filter("category", "food");
  filter("status", "planned");
  assert.equal(count(), 2);
  assert.match(nodes.results.innerHTML, /Chick-fil-A/);
  assert.match(nodes.results.innerHTML, /Italian Ice/);
  filter("area", "South & East");
  assert.equal(count(), 0);
  assert.match(nodes.results.innerHTML, /No matching projects/);
  nodes.clear.click();
  nodes.near.click();
  assert.ok(count() > 0 && count() < catalog.length);
  assert.equal(nodes.sort.value, "near");
  assert.match(nodes.results.innerHTML, /Austin Telco/);
  assert.equal(query(), "4500 Williams Drive, Georgetown, TX");
  assert.ok(nodes["map-legend"].hidden);
  nodes["show-list"].click();
  assert.ok(nodes.map.parentElement.hidden);
  nodes.results.emit("click", target({ project: "austin-telco-williams" }));
  assert.ok(nodes.details.open);
  assert.match(nodes["detail-content"].innerHTML, /TABS2027005927/);
  await nodes["copy-project"].emit("click");
  assert.match(clipboard[0], /\/development-map\/#project=austin-telco-williams$/);
  nodes["show-project-map"].click();
  assert.equal(nodes.details.open, false);
  assert.equal(nodes.map.parentElement.hidden, false);
  assert.equal(query(), "4519 Williams Drive, Georgetown, TX");
  assert.equal(new URL(nodes["open-google-map"].href).searchParams.get("api"), "1");
  nodes.fit.click();
  assert.equal(query(), "4500 Williams Drive, Georgetown, TX");
  nodes.clear.click();
  filter("search", "4519");
  assert.equal(query(), "4519 Williams Drive, Georgetown, TX");
  const mobile = start(390, undefined, "#project=high-school-four");
  assert.ok(mobile.nodes.details.open);
  assert.match(mobile.nodes["detail-content"].innerHTML, /Fall 2028/);
  assert.equal(new URL(mobile.nodes["google-embed"].src).searchParams.get("q"), "30.6543,-97.7242");
  const aged = start(920, "2028-01-01T12:00:00Z");
  assert.equal(Number.parseInt(aged.nodes["result-count"].textContent, 10), catalog.filter((item) => item.status !== "complete").length);

  const powered = start(920, undefined, "", true);
  await new Promise(setImmediate);
  const map = powered.mapInstances[0];
  const pins = () => powered.markers.filter((marker) => marker.map === map);
  assert.equal(map.options.mapId, "test-map-id");
  assert.ok(powered.nodes["google-embed"].hidden);
  assert.equal(powered.nodes["map-legend"].hidden, false);
  assert.ok(pins().length > 5);
  powered.nodes.search.value = "1411";
  powered.nodes.search.emit("input");
  assert.equal(pins().length, 2);
  const cluster = pins().find((marker) => marker.title === "2 projects here");
  cluster.emit("gmp-click");
  assert.match(powered.nodes["detail-content"].innerHTML, /Projects here/);
  powered.nodes["detail-content"].emit("click", target({ groupProject: "tony-c" }));
  assert.match(powered.nodes["detail-content"].innerHTML, /Pizza &amp; Beer Garden/);
  powered.context.gm_authFailure();
  assert.ok(powered.nodes["google-canvas"].hidden);
  assert.equal(powered.nodes["google-embed"].hidden, false);
  assert.equal(new URL(powered.nodes["google-embed"].src).searchParams.get("q"), "1411 S. I-35 frontage road, Georgetown, TX");
  console.log("Passed filtering, proximity, Google Maps links, selection, mocked project pins, clustering and API failure fallback.");
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
