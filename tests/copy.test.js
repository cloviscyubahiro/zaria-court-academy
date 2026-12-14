"use strict";
/* Checks the words on the page against the Zaria Court house rules. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const src = fs.readFileSync(path.join(__dirname, "../site/js/i18n.js"), "utf8");
const sandbox = { window: {} };
vm.runInNewContext(src, sandbox);
const STR = sandbox.window.ZCA_I18N;
const html = fs.readFileSync(path.join(__dirname, "../site/index.html"), "utf8");

const langs = ["en", "rw", "fr"];
const allText = (lang) => Object.values(STR[lang]).flat().join("\n");

test("every language has the same keys", () => {
  const keys = Object.keys(STR.en).sort();
  for (const lang of langs) assert.deepEqual(Object.keys(STR[lang]).sort(), keys, lang);
});

test("placeholders match in every language", () => {
  for (const key of Object.keys(STR.en)) {
    if (typeof STR.en[key] !== "string") continue;
    const want = (STR.en[key].match(/\{\w+\}/g) || []).sort();
    for (const lang of langs) {
      const got = (STR[lang][key].match(/\{\w+\}/g) || []).sort();
      assert.deepEqual(got, want, lang + "." + key);
    }
  }
});

test("twelve months in every language", () => {
  for (const lang of langs) assert.equal(STR[lang].months.length, 12, lang);
});

test("the brand line is the same words every time", () => {
  for (const lang of langs) assert.equal(STR[lang].brandLine, "Play here.", lang);
  assert.match(html, />Play here\.</);
});

test("no exclamation marks (Zaria tone: active language, not exclamation marks)", () => {
  for (const lang of langs) assert.doesNotMatch(allText(lang), /!/, lang);
  assert.doesNotMatch(html.replace(/<!--[\s\S]*?-->|<!doctype html>/gi, ""), /!/);
});

test("no property language with guests", () => {
  for (const lang of langs) assert.doesNotMatch(allText(lang), /\b(asset|mixed-use|activation)\b/i, lang);
});

test("no promises the academy has not confirmed (fees, prices, ages, times)", () => {
  for (const lang of langs) {
    assert.doesNotMatch(allText(lang), /\b(RWF|Frw|fees?|prices?|frais|prix|amafaranga|igiciro|aged? \d|ages \d|\d+\s?(am|pm))\b/i, lang);
  }
});

test("English words in the HTML match the English strings", () => {
  const re = /data-i18n="(\w+)"[^>]*>([^<]+)</g;
  let m;
  let count = 0;
  while ((m = re.exec(html))) {
    count += 1;
    assert.equal(m[2].trim(), STR.en[m[1]], m[1]);
  }
  assert.ok(count > 40, "expected the page to carry its English text");
});
