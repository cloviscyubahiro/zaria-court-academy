"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../site/js/lib/rules.js");

test("Rwandan phone numbers in the ways people type them", () => {
  const ok = [
    "078 123 4567", "0781234567", "781234567", "250781234567", "+250781234567",
    "+250 78 123 4567", "+250 0781234567", "00250781234567", "(078) 123-4567", "072 123 4567", "0731234567"
  ];
  for (const raw of ok) {
    const r = R.normalizePhone(raw);
    assert.equal(r.ok, true, raw);
    assert.match(r.e164, /^\+2507\d{8}$/, raw);
  }
  assert.equal(R.normalizePhone("078 123 4567").e164, "+250781234567");
  assert.equal(R.normalizePhone("0731234567").e164, "+250731234567");
});

test("numbers from other countries need + and the country code", () => {
  assert.equal(R.normalizePhone("+1 415 555 0100").e164, "+14155550100");
  assert.equal(R.normalizePhone("+33 6 12 34 56 78").e164, "+33612345678");
  assert.equal(R.normalizePhone("+256 772 123456").e164, "+256772123456");
});

test("bad phone numbers are refused with a reason", () => {
  assert.deepEqual(R.normalizePhone(""), { ok: false, reason: "missing" });
  assert.deepEqual(R.normalizePhone("   "), { ok: false, reason: "missing" });
  for (const raw of ["078123456", "07812345678", "0252123456", "+250 25 212 3456", "+25078", "abc", "078-12x-4567", "07+81234567", "+0 781234567"]) {
    assert.deepEqual(R.normalizePhone(raw), { ok: false, reason: "format" }, raw);
  }
});

test("phones are shown the Rwandan way", () => {
  assert.equal(R.formatPhone("+250781234567"), "+250 78 123 4567");
  assert.equal(R.formatPhone("+14155550100"), "+14155550100");
  assert.equal(R.formatPhone(""), "");
});

test("names need two characters and a letter, in any alphabet", () => {
  assert.equal(R.isName("Keza"), true);
  assert.equal(R.isName("  Uwase   Marie  "), true);
  assert.equal(R.isName("Élodie"), true);
  assert.equal(R.isName("Ngoga Jean-Paul"), true);
  assert.equal(R.isName("K"), false);
  assert.equal(R.isName("12"), false);
  assert.equal(R.isName(""), false);
  assert.equal(R.isName("x".repeat(81)), false);
});

test("email check is simple and allows empty elsewhere", () => {
  assert.equal(R.isEmail("parent@example.com"), true);
  assert.equal(R.isEmail("a.b+c@mail.co.rw"), true);
  assert.equal(R.isEmail("parent@example"), false);
  assert.equal(R.isEmail("parent example.com"), false);
  assert.equal(R.isEmail("@example.com"), false);
});

test("age counts whole years and birthdays", () => {
  assert.equal(R.ageOn("2016-12-13", "2026-12-13"), 10);
  assert.equal(R.ageOn("2016-12-14", "2026-12-13"), 9);
  assert.equal(R.ageOn("2016-02-29", "2026-02-28"), 9);
  assert.equal(R.ageOn("2016-02-29", "2026-03-01"), 10);
});

test("date of birth from the three selects", () => {
  const today = "2026-12-13";
  assert.deepEqual(R.checkDob("12", "4", "2016", today, 2, 20), { ok: true, iso: "2016-04-12", age: 10 });
  assert.equal(R.checkDob("", "4", "2016", today).reason, "missing");
  assert.equal(R.checkDob("31", "4", "2016", today).reason, "invalid");      // 31 April
  assert.equal(R.checkDob("29", "2", "2017", today).reason, "invalid");      // not a leap year
  assert.equal(R.checkDob("29", "2", "2016", today).ok, true);               // leap year
  assert.equal(R.checkDob("14", "12", "2026", today).reason, "invalid");     // tomorrow
  assert.equal(R.checkDob("1", "1", "2026", today, 2, 20).reason, "invalid"); // too young: likely a slip
  assert.equal(R.checkDob("1", "1", "2000", today, 2, 20).reason, "invalid"); // 26: not a child
  assert.equal(R.checkDob("13", "12", "2024", today, 2, 20).ok, true);       // exactly 2 today
});

test("source tag is cleaned", () => {
  assert.equal(R.cleanSource("QR"), "qr");
  assert.equal(R.cleanSource("court-sign_1"), "court-sign_1");
  assert.equal(R.cleanSource("<script>"), "script");
  assert.equal(R.cleanSource(null), "");
});

test("text templates fill known keys only", () => {
  assert.equal(R.fmt("Thank you, {name}.", { name: "Ama" }), "Thank you, Ama.");
  assert.equal(R.fmt("{a} {b}", { a: 1 }), "1 {b}");
});

test("cleanText trims, collapses and cuts", () => {
  assert.equal(R.cleanText("  a \n\t b  "), "a b");
  assert.equal(R.cleanText("abcdef", 3), "abc");
  assert.equal(R.cleanText(null), "");
});

test("ids are UUIDs and differ", () => {
  const a = R.makeId();
  const b = R.makeId();
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(a, b);
});
