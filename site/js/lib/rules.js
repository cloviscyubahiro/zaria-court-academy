/* Zaria Court Academy: pure rules shared by the page and the Node tests.
   No DOM here. Loaded as a classic script (window.ZCA_RULES) and by Node (module.exports). */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.ZCA_RULES = api;
  }
}(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // Any letter in any alphabet. Older browsers without \p{L} fall back to Latin letters.
  var LETTER = (function () {
    try { return new RegExp("\\p{L}", "u"); } catch (e) { return /[A-Za-zÀ-ɏ]/; }
  }());

  /** Trim, turn control characters into spaces, collapse runs of spaces, cut to max. */
  function cleanText(value, max) {
    var s = String(value == null ? "" : value)
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return max ? s.slice(0, max) : s;
  }

  /** A name needs at least two characters and at least one letter. */
  function isName(value) {
    var s = cleanText(value);
    return s.length >= 2 && s.length <= 80 && LETTER.test(s);
  }

  function isEmail(value) {
    var s = cleanText(value);
    return s.length <= 120 && /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(s);
  }

  /**
   * Phone numbers.
   * Rwandan mobiles can be typed as 078 123 4567, 0781234567, 781234567, 250781234567,
   * +250 78 123 4567 or +250 0781234567. Other countries need + and the country code.
   * Returns { ok: true, e164: "+250781234567" } or { ok: false, reason: "missing" | "format" }.
   */
  function normalizePhone(raw) {
    var s = cleanText(raw, 40);
    if (!s) return { ok: false, reason: "missing" };
    if (!/^(\+|00)?[0-9()\-.\s]+$/.test(s)) return { ok: false, reason: "format" };

    var international = s.charAt(0) === "+" || s.slice(0, 2) === "00";
    var digits = s.replace(/\D/g, "");
    if (s.slice(0, 2) === "00") digits = digits.slice(2);

    if (!international) {
      if (/^07\d{8}$/.test(digits)) digits = "250" + digits.slice(1);
      else if (/^7\d{8}$/.test(digits)) digits = "250" + digits;
      else if (!/^2500?7\d{8}$/.test(digits)) return { ok: false, reason: "format" };
    }
    if (/^25007\d{8}$/.test(digits)) digits = "250" + digits.slice(4); // +250 078...

    if (digits.slice(0, 3) === "250") {
      if (!/^2507\d{8}$/.test(digits)) return { ok: false, reason: "format" };
    } else if (!/^[1-9]\d{7,14}$/.test(digits)) {
      return { ok: false, reason: "format" };
    }
    return { ok: true, e164: "+" + digits };
  }

  /** "+250781234567" -> "+250 78 123 4567". Other countries stay as + and digits. */
  function formatPhone(e164) {
    var d = String(e164 || "").replace(/\D/g, "");
    if (/^2507\d{8}$/.test(d)) return "+250 " + d.slice(3, 5) + " " + d.slice(5, 8) + " " + d.slice(8);
    return d ? "+" + d : "";
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }

  /** Today's date on this device, as YYYY-MM-DD. */
  function todayISO(now) {
    var d = now || new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function parseISO(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
  }

  /** Whole years between two YYYY-MM-DD dates. */
  function ageOn(dobISO, onISO) {
    var b = parseISO(dobISO);
    var t = parseISO(onISO);
    if (!b || !t) return NaN;
    var age = t.y - b.y;
    if (t.m < b.m || (t.m === b.m && t.d < b.d)) age -= 1;
    return age;
  }

  /**
   * Date of birth from the three selects.
   * Returns { ok: true, iso, age } or { ok: false, reason: "missing" | "invalid" }.
   * minAge and maxAge only catch slips (for example this year chosen by mistake).
   */
  function checkDob(day, month, year, onISO, minAge, maxAge) {
    var d = parseInt(day, 10);
    var m = parseInt(month, 10);
    var y = parseInt(year, 10);
    if (!d || !m || !y) return { ok: false, reason: "missing" };
    var dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
      return { ok: false, reason: "invalid" };
    }
    var iso = y + "-" + pad(m) + "-" + pad(d);
    if (iso > onISO) return { ok: false, reason: "invalid" };
    var age = ageOn(iso, onISO);
    var lo = minAge == null ? 2 : minAge;
    var hi = maxAge == null ? 20 : maxAge;
    if (age < lo || age > hi) return { ok: false, reason: "invalid" };
    return { ok: true, iso: iso, age: age };
  }

  /** Where the person came from (?src=qr). Letters, digits, - and _ only. */
  function cleanSource(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  }

  /** "Hello {name}" + { name: "Ama" } -> "Hello Ama". Unknown keys stay as they are. */
  function fmt(template, vars) {
    vars = vars || {};
    return String(template).replace(/\{(\w+)\}/g, function (all, key) {
      return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : all;
    });
  }

  /** A random id for each registration, so a retried send is saved only once. */
  function makeId() {
    var c = typeof crypto !== "undefined" ? crypto : null;
    if (c && typeof c.randomUUID === "function") return c.randomUUID();
    var b = new Uint8Array(16);
    if (c && typeof c.getRandomValues === "function") {
      c.getRandomValues(b);
    } else {
      for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    }
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    var h = Array.prototype.map.call(b, function (x) { return (x + 0x100).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }

  return {
    cleanText: cleanText,
    isName: isName,
    isEmail: isEmail,
    normalizePhone: normalizePhone,
    formatPhone: formatPhone,
    todayISO: todayISO,
    ageOn: ageOn,
    checkDob: checkDob,
    cleanSource: cleanSource,
    fmt: fmt,
    makeId: makeId
  };
}));
