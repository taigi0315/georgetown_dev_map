const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

// Exercise the application and its event wiring with a DOM test double.
// Browser rendering and the live Google services need a real browser.
function start(width, date = "2026-11-28T08:00:00Z", hash = "", configured = false) {
  const nodes = {};
  class Element {
    constructor(id = "") {
      this.id = id;
      this.listeners = {};
      this.attributes = {};
      this.children = [];
      this.dataset = {};
      this.style = { setProperty() {} };
      this.classList = { add() {}, remove() {}, toggle() {} };
      this.clientWidth = width;
      this.clientHeight = width > 750 ? 603 : 375;
      this.offsetHeight = 80;
      this.value = "";
      this.hidden = false;
      this.isConnected = true;
      this.innerHTML = "";
    }
    get innerHTML() { return this.markup; }
    set innerHTML(value) {
      this.markup = value;
      if (["category", "status", "area"].includes(this.id)) {
        this.choices = Array.from(value.matchAll(/data-filter-value="([^"]*)"/g), ([, key]) => {
          const button = new Element();
          button.dataset.filterValue = key.replace(/&amp;/g, "&");
          button.parentElement = this;
          return button;
        });
      }
      if (this.id === "results") {
        for (const id of this.cardIds || []) delete nodes[id];
        this.cardIds = [];
        for (const [, id, expanded, hidden, details] of value.matchAll(
          /id="card-([a-z0-9-]+)"[^>]*aria-expanded="([^"]+)"[\s\S]*?id="details-\1"( hidden)?>([\s\S]*?)<\/article>/g
        )) {
          const card = new Element("card-" + id);
          card.dataset.project = id;
          card.setAttribute("aria-expanded", expanded);
          const content = new Element("details-" + id);
          content.hidden = Boolean(hidden);
          content.innerHTML = details;
          nodes[card.id] = card;
          nodes[content.id] = content;
          this.cardIds.push(card.id, content.id);
        }
      }
    }
    setAttribute(key, value) { this.attributes[key] = String(value); }
    getAttribute(key) { return this[key] ?? this.attributes[key] ?? null; }
    add(option) { this.children.push(option); }
    append(child) { this.children.push(child); }
    querySelectorAll(selector) {
      if (selector === "[data-filter-view]") return this.filterViews || [];
      if (selector === "[data-filter-value]") return this.choices || [];
      return [];
    }
    querySelector(selector) {
      if (selector === ".share-confirm" && this.innerHTML.includes('class="share-confirm"')) return new Element();
      return null;
    }
    closest(selector) {
      const key = selector.slice(6, -1).replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
      return Object.hasOwn(this.dataset, key) ? this : null;
    }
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
    reset() {
      nodes.search.value = "";
      nodes.sort.value = "recent";
    }
  }
  const html = read("index.html");
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) nodes[id] = new Element(id);
  nodes["list-filters"].filterViews = Array.from(html.matchAll(/data-filter-view="([^"]+)"[^>]*>([^<]+)/g), ([, dimension, label]) => {
    const button = new Element();
    button.dataset.filterView = dimension;
    button.textContent = label;
    return button;
  });
  nodes.status.hidden = true;
  nodes.area.hidden = true;
  nodes.map.parentElement = new Element();
  nodes.sort.value = "recent";
  nodes.sort.options = [{ textContent: "Latest updates" }];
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
  const zoom = () => Number(new URL(nodes["google-embed"].src).searchParams.get("z"));
  const search = (value) => { nodes.search.value = value; nodes.search.emit("input"); };
  const target = (dataset) => ({
    dataset,
    closest(selector) {
      const key = selector.slice(6, -1).replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
      return Object.hasOwn(dataset, key) ? this : null;
    }
  });
  const choose = (dimension, value) => {
    const filters = nodes["list-filters"];
    filters.emit("click", filters.filterViews.find((tab) => tab.dataset.filterView === dimension));
    assert.equal(nodes[dimension].hidden, false);
    const choice = nodes[dimension].choices.find((button) => button.dataset.filterValue === value);
    filters.emit("click", choice);
    assert.equal(choice.getAttribute("aria-pressed"), "true");
  };
  assert.equal(count(), catalog.length);
  assert.equal(new URL(nodes["google-embed"].src).hostname, "maps.google.com");
  assert.equal(query(), "Georgetown, TX");
  assert.ok(nodes["google-canvas"].hidden);
  assert.equal(zoom(), 12);
  nodes["zoom-in"].click();
  assert.equal(zoom(), 13);
  nodes["zoom-out"].click();
  assert.equal(zoom(), 12);
  search("williams");
  choose("category", "food");
  choose("status", "planned");
  assert.equal(count(), 2);
  assert.match(nodes.results.innerHTML, /Chick-fil-A/);
  assert.match(nodes.results.innerHTML, /Italian Ice/);
  choose("area", "South & East");
  assert.equal(count(), 0);
  assert.match(nodes.results.innerHTML, /No matching listings/);
  nodes.clear.click();
  nodes.near.click();
  assert.ok(count() > 0 && count() < catalog.length);
  assert.equal(nodes.sort.value, "near");
  assert.match(nodes.results.innerHTML, /Austin Telco/);
  assert.equal(query(), "4500 Williams Drive, Georgetown, TX");
  assert.ok(nodes["map-legend"].hidden);
  nodes["show-list"].click();
  assert.ok(nodes.map.parentElement.hidden);
  const telcoCard = nodes["card-austin-telco-williams"];
  const telcoDetails = nodes["details-austin-telco-williams"];
  assert.equal(telcoDetails.hidden, true);
  nodes.results.emit("click", telcoCard);
  assert.equal(telcoCard.getAttribute("aria-expanded"), "true");
  assert.equal(telcoDetails.hidden, false);
  assert.match(telcoDetails.innerHTML, /TABS2027005927/);
  await nodes.results.emit("click", target({ projectAction: "copy" }));
  assert.match(clipboard[0], /\/development-map\/#project=austin-telco-williams$/);
  nodes.results.emit("click", target({ projectAction: "map" }));
  assert.equal(telcoDetails.hidden, false);
  assert.equal(nodes.map.parentElement.hidden, false);
  assert.equal(query(), "4519 Williams Drive, Georgetown, TX");
  assert.equal(zoom(), 16);
  nodes["zoom-in"].click();
  assert.equal(query(), "4519 Williams Drive, Georgetown, TX");
  assert.equal(zoom(), 17);
  assert.equal(new URL(nodes["open-google-map"].href).searchParams.get("api"), "1");
  const otherCard = Object.values(nodes).find((node) => node.dataset.project && node !== telcoCard);
  nodes.results.emit("click", otherCard);
  assert.equal(telcoDetails.hidden, true);
  assert.equal(otherCard.getAttribute("aria-expanded"), "true");
  nodes.results.emit("keydown", otherCard, { key: "Escape" });
  assert.equal(otherCard.getAttribute("aria-expanded"), "false");
  nodes.fit.click();
  assert.equal(query(), "4500 Williams Drive, Georgetown, TX");
  assert.equal(zoom(), 14);
  nodes.clear.click();
  choose("category", "afterschool");
  search("afterschool");
  assert.equal(count(), 2);
  search("after school Ford");
  assert.equal(count(), 1);
  assert.match(nodes.results.innerHTML, /Evolution Martial Arts/);
  nodes.clear.click();
  choose("category", "music");
  search("cello");
  assert.equal(count(), 1);
  assert.match(nodes.results.innerHTML, /Dolce Music Studio/);
  nodes.clear.click();
  choose("category", "ninja");
  assert.equal(count(), 2);
  assert.match(nodes.results.innerHTML, /AcroTex.*Texas Excel/);
  nodes.clear.click();
  choose("category", "events");
  assert.equal(count(), 3);
  assert.equal(nodes.sort.options[0].textContent, "Soonest first");
  assert.match(nodes.results.innerHTML, /Christmas Stroll.*Pajama Jam.*Willie Afterdark/);
  nodes.clear.click();
  choose("status", "scheduled");
  assert.equal(count(), 3);
  assert.equal(nodes.sort.options[0].textContent, "Soonest first");
  nodes.clear.click();
  search("4519");
  assert.equal(query(), "4519 Williams Drive, Georgetown, TX");
  const mobile = start(390, undefined, "#project=high-school-four");
  assert.equal(mobile.nodes["details-high-school-four"].hidden, false);
  assert.match(mobile.nodes["details-high-school-four"].innerHTML, /fourth high school is under construction/i);
  assert.equal(new URL(mobile.nodes["google-embed"].src).searchParams.get("q"), "30.6543,-97.7242");
  const aged = start(920, "2028-01-01T12:00:00Z");
  assert.equal(Number.parseInt(aged.nodes["result-count"].textContent, 10), catalog.filter((item) => item.status !== "complete" && !item.ends).length);
  const eventLastNight = start(920, "2026-12-07T05:55:00Z");
  assert.ok(eventLastNight.nodes["card-christmas-stroll-2026"]);
  const afterEvent = start(920, "2026-12-07T06:05:00Z");
  assert.equal(afterEvent.nodes["card-christmas-stroll-2026"], undefined);
  assert.ok(afterEvent.nodes["card-palace-pajama-jam-2026"]);

  const powered = start(920, undefined, "", true);
  await new Promise(setImmediate);
  const map = powered.mapInstances[0];
  const pins = () => powered.markers.filter((marker) => marker.map === map);
  assert.equal(map.options.mapId, "test-map-id");
  const initialZoom = map.getZoom();
  powered.nodes["zoom-in"].click();
  assert.equal(map.getZoom(), initialZoom + 1);
  powered.nodes["zoom-out"].click();
  assert.equal(map.getZoom(), initialZoom);
  map.setZoom(18);
  powered.nodes["zoom-in"].click();
  assert.equal(map.getZoom(), 19);
  assert.equal(powered.nodes["zoom-in"].disabled, true);
  powered.nodes["zoom-out"].click();
  assert.equal(powered.nodes["zoom-in"].disabled, false);
  map.setZoom(initialZoom);
  assert.ok(powered.nodes["google-embed"].hidden);
  assert.equal(powered.nodes["map-legend"].hidden, false);
  assert.ok(pins().length > 5);
  powered.nodes.search.value = "1411";
  powered.nodes.search.emit("input");
  assert.equal(pins().length, 2);
  const cluster = pins().find((marker) => marker.title === "2 projects here");
  cluster.emit("gmp-click");
  assert.equal(powered.nodes["cluster-panel"].hidden, false);
  assert.match(powered.nodes["cluster-projects"].innerHTML, /Pizza &amp; Beer Garden/);
  powered.nodes["cluster-projects"].emit("click", target({ groupProject: "tony-c" }));
  assert.equal(powered.nodes["cluster-panel"].hidden, true);
  assert.equal(powered.nodes["details-tony-c"].hidden, false);
  powered.context.gm_authFailure();
  assert.ok(powered.nodes["google-canvas"].hidden);
  assert.equal(powered.nodes["google-embed"].hidden, false);
  assert.equal(new URL(powered.nodes["google-embed"].src).searchParams.get("q"), "1411 S. I-35 frontage road, Georgetown, TX");
  console.log("Passed sidebar filters, inline details, link sharing, Google Maps zoom, mocked project pins, clustering and API failure fallback.");
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
