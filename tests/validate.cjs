const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const read = (filename) => fs.readFileSync(path.join(root, filename), "utf8");
const context = vm.createContext({});
new vm.Script(read("data.js"), { filename: "data.js" }).runInContext(context);
new vm.Script(read("app.js"), { filename: "app.js" });
const { georgetown } = context;
const unique = new Set();
const exactDay = /^\d{4}-\d{2}-\d{2}$/;
function checkPoint([lat, lon]) {
  assert.ok(lat > 30.5 && lat < 30.8 && lon > -97.87 && lon < -97.55);
}
function checkSource([label, url]) {
  assert.ok(label.length > 2);
  assert.equal(new URL(url).protocol, "https:");
}
function checkDay(date) {
  assert.match(date, exactDay);
  assert.equal(new Date(date).toISOString().slice(0, 10), date);
}
checkDay(georgetown.reviewed);
checkPoint(georgetown.reference);
georgetown.sources.forEach(checkSource);
georgetown.projects.forEach((item) => {
  assert.match(item.id, /^[a-z0-9-]+$/);
  assert.ok(!unique.has(item.id), "Duplicate ID: " + item.id);
  unique.add(item.id);
  assert.ok(Object.hasOwn(georgetown.categories, item.category), item.id);
  assert.ok(Object.hasOwn(georgetown.statuses, item.status), item.id);
  assert.ok(georgetown.areas.includes(item.area), item.id);
  checkPoint(item.point);
  checkDay(item.date);
  assert.ok(item.date <= georgetown.reviewed, item.id);
  assert.ok(item.name && item.where && item.summary && item.impact && item.timing && item.evidence, item.id);
  assert.ok(item.sources.length, item.id);
  item.sources.forEach(checkSource);
  if (item.status === "complete") {
    assert.match(item.completed, /^\d{4}-\d{2}(-\d{2})?$/, item.id);
    checkDay(item.completed.length === 7 ? item.completed + "-01" : item.completed);
    assert.ok(item.completed <= georgetown.reviewed, item.id);
  } else assert.equal(item.completed, undefined, item.id);
  if (item.category === "events") {
    assert.equal(item.status, "scheduled");
    checkDay(item.starts);
    checkDay(item.ends);
    assert.ok(item.starts <= item.ends, item.id);
  } else {
    assert.notEqual(item.status, "scheduled");
    assert.equal(item.starts, undefined, item.id);
    assert.equal(item.ends, undefined, item.id);
  }
});
Object.keys(georgetown.categories).forEach((category) => assert.ok(georgetown.projects.some((item) => item.category === category), category));
Object.keys(georgetown.statuses).forEach((status) => assert.ok(georgetown.projects.some((item) => item.status === status), status));
const html = read("index.html");
const localAssets = [...html.matchAll(/(?:href|src)="\.\/([^"]+)"/g)].map((match) => match[1]);
assert.ok(localAssets.length >= 4);
localAssets.forEach((filename) => assert.ok(fs.statSync(path.join(root, filename)).isFile(), filename));
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length);
console.log("Validated " + unique.size + " project records, " + georgetown.sources.length + " source-directory links, and " + new Set(localAssets).size + " packaged assets.");
