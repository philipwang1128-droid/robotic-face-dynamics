// Compare the browser's numeric functions and static assets to Python outputs.
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
const path = require("node:path");
const {pulseInteraction, meanError, changes} = require("../interaction.js");
const root = path.resolve(__dirname, "..");
const dir = path.resolve(process.argv[2] || path.join(root, "build"));
const source = fs.readFileSync(path.join(dir, "results", "explorer.js"), "utf8");
const data = JSON.parse(source.trim().replace(/^window\.RECORDING=/, "").slice(0, -1));
const html = fs.readFileSync(path.join(dir, "explorer.html"), "utf8");
assert.ok(!html.includes("<script src="));
assert.equal((html.match(/data:image\/png;base64,/g) || []).length, 200);
const page = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const [, code] of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
  new Function(code); // Syntax check of the UI source without a browser.
}
assert.deepEqual(data.pred.map(p => meanError(p, data.y).toFixed(3)), ["0.749", "0.562", "0.545"]);
assert.equal((meanError(data.pred[2], data.y, 160, 40) -
              meanError(data.pred[1], data.y, 160, 40)).toFixed(3), "0.137");
assert.equal(changes(data.delta, 2).filter(x => x === 0).length, 166);
assert.equal(changes(data.delta, 0).filter(x => x === 0).length, 200);
assert.equal(changes(data.delta, 2)[100].toFixed(4), "0.1564");
const csv = fs.readFileSync(path.join(dir, "results", "pulses.csv"), "utf8");
for (const gap of [30, 180]) {
  const rows = csv.trim().split("\n").slice(1).map(row => row.split(",").map(Number));
  const truth = rows.filter(r => r[0] === gap && r[1] >= 0 && r[1] <= 300);
  const trace = pulseInteraction(gap, 0.5);
  assert.equal(truth.length, trace.length);
  trace.forEach((v, i) => assert.ok(Math.abs(v - truth[i].at(-1)) < 1e-11));
  assert.ok(pulseInteraction(gap, 0).every(v => v === 0));
}
console.log("Explorer data, model scores, weight shifts and both simulated curves passed.");
