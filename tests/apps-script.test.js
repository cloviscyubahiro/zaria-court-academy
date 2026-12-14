"use strict";
/* Runs apps-script/Code.gs against a small stand-in for Google Sheets, so the saving logic
   (checks, duplicates, references, column order, formula safety, the academy tabs) can be
   tested without a Google account. It does not prove Google's own services behave the same. */
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const CODE = fs.readFileSync(path.join(__dirname, "../apps-script/Code.gs"), "utf8");

function fakeGoogle() {
  const props = {};
  const sheets = [];
  const mail = [];

  function makeSheet(name) {
    const cells = {};          // "r,c" -> { v, f, fmt, formula, dv }
    const sh = {
      name, maxRows: 1000, frozen: 0, tab: null, protections: [],
      cell(r, c) { const k = r + "," + c; return cells[k] || (cells[k] = { v: "", fmt: "General", formula: "", dv: null }); },
      has(r, c) { const x = cells[r + "," + c]; return x && (x.v !== "" || x.formula); },
      getName() { return name; },
      setName(n) { sh.name = n; name = n; return sh; },
      getLastRow() { let m = 0; for (const k in cells) { const [r, c] = k.split(",").map(Number); if (sh.has(r, c)) m = Math.max(m, r); } return m; },
      getLastColumn() { let m = 0; for (const k in cells) { const [r, c] = k.split(",").map(Number); if (sh.has(r, c)) m = Math.max(m, c); } return m; },
      getMaxRows() { return sh.maxRows; },
      insertRowsAfter(after, n) { sh.maxRows += n; },
      setFrozenRows(n) { sh.frozen = n; },
      setColumnWidth() {},
      setTabColor(c) { sh.tab = c; },
      clear() { for (const k in cells) delete cells[k]; },
      getProtections() { return sh.protections.map((p) => ({ remove() { sh.protections.splice(sh.protections.indexOf(p), 1); } })); },
      protect() { const p = { warning: false, setDescription() { return p; }, setWarningOnly(w) { p.warning = w; return p; } }; sh.protections.push(p); return p; },
      getRange(a, b, nr, nc) {
        let r = a, c = b;
        if (typeof a === "string") { r = 1; c = 1; nr = 1; nc = 1; }
        nr = nr || 1; nc = nc || 1;
        const rng = {
          getSheet() { return sh; },
          getRow() { return r; },
          setValues(rows) { rows.forEach((row, i) => row.forEach((v, j) => {
            const cell = sh.cell(r + i, c + j);
            if (typeof v === "string" && v.charAt(0) === "=") { cell.formula = v; cell.v = "(formula)"; } else { cell.v = v; cell.formula = ""; }
          })); return rng; },
          setNumberFormats(rows) { rows.forEach((row, i) => row.forEach((f, j) => { sh.cell(r + i, c + j).fmt = f; })); return rng; },
          setNumberFormat(f) { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) sh.cell(r + i, c + j).fmt = f; return rng; },
          setDataValidation(dv) { for (let i = 0; i < nr; i++) sh.cell(r + i, c).dv = dv; return rng; },
          getDataValidation() { return sh.cell(r, c).dv; },
          getValue() { return sh.cell(r, c).v; },
          setFormula(f) { const cell = sh.cell(r, c); cell.formula = f; cell.v = "Reference"; return rng; },
          getDisplayValue() { return String(sh.cell(r, c).v); },
          setFontWeight() { return rng; }, setBackground() { return rng; }, setFontColor() { return rng; },
          setVerticalAlignment() { return rng; }, setWrap() { return rng; },
          createTextFinder(text) {
            return { matchEntireCell() { return this; }, findNext() {
              for (let i = 0; i < nr; i++) if (String(sh.cell(r + i, c).v) === text) return sh.getRange(r + i, c);
              return null;
            } };
          }
        };
        return rng;
      }
    };
    return sh;
  }

  sheets.push(makeSheet("Sheet1"));
  const ss = {
    getId() { return "sheet-123"; },
    getUrl() { return "https://docs.google.com/spreadsheets/d/sheet-123"; },
    setSpreadsheetTimeZone(tz) { ss.tz = tz; },
    getSheets() { return sheets; },
    getSheetByName(n) { return sheets.find((s) => s.name === n) || null; },
    insertSheet(n, i) { const s = makeSheet(n); if (i === 0) sheets.unshift(s); else sheets.push(s); return s; }
  };

  const ctx = {
    console: { error() {}, log() {} },
    Logger: { log() {} },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => ss,
      openById: (id) => { assert.equal(id, "sheet-123"); return ss; },
      flush() {},
      ProtectionType: { SHEET: "SHEET" },
      newDataValidation() { const b = { list: null, requireValueInList(l) { b.list = l; return b; }, setAllowInvalid() { return b; }, build() { return { list: b.list }; } }; return b; }
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput(s) { return { s, setMimeType() { return this; }, getContent() { return s; } }; }
    },
    MailApp: { sendEmail(o) { mail.push(o); } },
    Utilities: { formatDate: () => "2026-12-13" }
  };
  vm.createContext(ctx);
  vm.runInContext(CODE, ctx);
  return { ctx, ss, sheets, props, mail };
}

function goodParams(over) {
  return Object.assign({
    submission_id: "11111111-2222-4333-8444-555555555555",
    academy: "Basketball, Football",
    child_last_name: "Uwase",
    child_first_name: "Keza",
    child_dob: "2016-04-12",
    child_age: "10",
    child_gender: "Girl",
    child_school: "Green Hills Academy",
    child_experience: "A little",
    child_health: "Mild asthma, has an inhaler",
    parent_last_name: "Uwase",
    parent_first_name: "Marie",
    parent_relationship: "Mother",
    parent_phone: "+250781234567",
    parent_email: "marie@example.com",
    emergency_last_name: "Mugisha",
    emergency_first_name: "Jean",
    emergency_phone: "+250731234567",
    photo_consent: "No",
    agree_join: "Yes", agree_care: "Yes", agree_privacy: "Yes",
    lang: "rw",
    source: "qr",
    website: ""
  }, over || {});
}

function post(g, params) { return JSON.parse(g.ctx.doPost({ parameter: params }).getContent()); }

function row(g, r) {
  const sh = g.ss.getSheetByName("Registrations");
  const titles = [];
  for (let c = 1; c <= 27; c++) titles.push(sh.cell(1, c).v);
  const out = {};
  titles.forEach((t, i) => { out[t] = sh.cell(r, i + 1).v; });
  return out;
}

test("setup builds the Registrations tab and two read-only academy tabs", () => {
  const g = fakeGoogle();
  g.ctx.setup();
  assert.equal(g.sheets[0].name, "Registrations", "the empty first sheet is reused");
  const sh = g.ss.getSheetByName("Registrations");
  assert.equal(sh.cell(1, 1).v, "Reference");
  assert.equal(sh.cell(1, 27).v, "Staff notes");
  assert.equal(sh.cell(1, 4).v, "Child last name");
  assert.equal(sh.cell(1, 5).v, "Child first name");
  assert.equal(sh.frozen, 1);
  assert.equal(sh.cell(2, 15).fmt, "@", "phone column is plain text");
  assert.deepEqual(Array.from(sh.cell(2, 26).dv.list), ["New", "Contacted", "Enrolled", "Not joining"]);
  assert.equal(g.ss.tz, "Africa/Kigali");
  assert.equal(g.props.SHEET_ID, "sheet-123");

  const bb = g.ss.getSheetByName("Basketball");
  const fb = g.ss.getSheetByName("Football");
  assert.equal(bb.cell(1, 1).formula,
    "=QUERY('Registrations'!A:AA,\"select A,B,C,D,E,F,G,H,I,J,K,L,M,N,O,P,Q,R,S,T,U,Z,AA where C contains 'Basketball' order by B desc\",1)");
  assert.match(fb.cell(1, 1).formula, /where C contains 'Football'/);
  assert.equal(bb.protections.length, 1);
  assert.equal(bb.protections[0].warning, true);

  g.ctx.setup(); // running setup twice is safe
  assert.equal(g.ss.getSheetByName("Basketball").protections.length, 1);
});

test("a good registration is saved as one row with a reference", () => {
  const g = fakeGoogle();
  g.ctx.setup();
  const res = post(g, goodParams());
  assert.deepEqual(res, { ok: true, ref: "ZCA-0001" });
  const r = row(g, 2);
  assert.equal(r.Reference, "ZCA-0001");
  assert.ok(r.Received instanceof Date || Object.prototype.toString.call(r.Received) === "[object Date]");
  assert.equal(r.Academy, "Basketball, Football");
  assert.equal(r["Child last name"], "Uwase");
  assert.equal(r["Child first name"], "Keza");
  assert.equal(r["Parent last name"], "Uwase");
  assert.equal(r["Parent first name"], "Marie");
  assert.equal(r["Emergency contact last name"], "Mugisha");
  assert.equal(r["Emergency contact first name"], "Jean");
  assert.equal(r["Age when registered"], 10);
  assert.equal(r["Date of birth"].getFullYear(), 2016);
  assert.equal(r.Phone, "+250781234567");
  assert.equal(r.WhatsApp, "https://wa.me/250781234567");
  assert.equal(r["Photos and videos OK"], "No");
  assert.equal(r["Form language"], "rw");
  assert.equal(r["Came from"], "qr");
  assert.equal(r.Status, "New");
  assert.equal(g.ss.getSheetByName("Registrations").cell(2, 15).fmt, "@");
});

test("the same registration sent twice is saved once", () => {
  const g = fakeGoogle();
  g.ctx.setup();
  assert.equal(post(g, goodParams()).ref, "ZCA-0001");
  const again = post(g, goodParams());
  assert.deepEqual(again, { ok: true, ref: "ZCA-0001", duplicate: true });
  assert.equal(g.ss.getSheetByName("Registrations").getLastRow(), 2);
});

test("references count up and are never reused", () => {
  const g = fakeGoogle();
  g.ctx.setup();
  assert.equal(post(g, goodParams({ submission_id: "a-1" })).ref, "ZCA-0001");
  assert.equal(post(g, goodParams({ submission_id: "a-2" })).ref, "ZCA-0002");
  g.ss.getSheetByName("Registrations").getRange(3, 1, 1, 27).setValues([new Array(27).fill("")]);
  assert.equal(post(g, goodParams({ submission_id: "a-3" })).ref, "ZCA-0003");
});

test("anything missing or unexpected is refused, and nothing is saved", () => {
  const g = fakeGoogle();
  g.ctx.setup();
  const bad = [
    { academy: "Tennis" }, { academy: "" }, { child_last_name: "K" }, { child_first_name: "" },
    { parent_first_name: "1" }, { emergency_last_name: "" }, { child_dob: "2016-02-30" },
    { child_dob: "1990-01-01" }, { child_gender: "x" }, { child_experience: "" },
    { parent_relationship: "Neighbour" }, { parent_phone: "0781234567" }, { parent_phone: "+25025212345" },
    { parent_email: "nope" }, { emergency_phone: "" }, { photo_consent: "" },
    { agree_care: "" }, { submission_id: "" }
  ];
  bad.forEach((over, i) => {
    const res = post(g, goodParams(Object.assign({ submission_id: "bad-" + i }, over)));
    assert.equal(res.ok, false, JSON.stringify(over));
    assert.equal(res.error, "invalid");
  });
  assert.equal(g.ss.getSheetByName("Registrations").getLastRow(), 1);
});

test("text that looks like a formula is never stored as one", () => {
  const g = fakeGoogle();
  g.ctx.setup();
  post(g, goodParams({
    child_first_name: '=HYPERLINK("http://evil.test","x") Keza',
    child_health: "- asthma\n- peanuts",
    parent_first_name: "+Marie",
    child_school: "@school"
  }));
  const sh = g.ss.getSheetByName("Registrations");
  for (let c = 1; c <= 27; c++) assert.equal(sh.cell(2, c).formula, "", "column " + c);
  const r = row(g, 2);
  assert.equal(r["Child first name"], 'HYPERLINK("http://evil.test","x") Keza');
  assert.equal(r["Health notes"], "asthma - peanuts");
  assert.equal(r["Parent first name"], "Marie");
  assert.equal(r.School, "school");
});

test("the spam trap answers ok but saves nothing", () => {
  const g = fakeGoogle();
  g.ctx.setup();
  assert.deepEqual(post(g, goodParams({ website: "http://spam.test" })), { ok: true, ref: "" });
  assert.equal(g.ss.getSheetByName("Registrations").getLastRow(), 1);
});

test("the alert email, when switched on, carries no personal details", () => {
  const g = fakeGoogle();
  g.ctx.setup();
  vm.runInContext('SETTINGS.notifyEmail = "academy@example.com";', g.ctx);
  post(g, goodParams());
  assert.equal(g.mail.length, 1);
  const text = g.mail[0].subject + " " + g.mail[0].body;
  assert.match(text, /ZCA-0001/);
  for (const secret of ["Keza", "Marie", "781234567", "asthma", "marie@example.com"]) {
    assert.doesNotMatch(text, new RegExp(secret), secret);
  }
});

test("a browser visit to the web app URL shows it is running", () => {
  const g = fakeGoogle();
  assert.deepEqual(JSON.parse(g.ctx.doGet().getContent()), { ok: true, service: "Zaria Court Academy registrations" });
});

test("the formula helper switches to semicolons outside quotes only", () => {
  const g = fakeGoogle();
  assert.equal(g.ctx.semicolonArgs_('=QUERY(A:B,"select A,B",1)'), '=QUERY(A:B;"select A,B";1)');
});
