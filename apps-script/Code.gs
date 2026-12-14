/**
 * Zaria Court Academy: registrations receiver (Google Apps Script)
 *
 * Saves each registration from the academy form as one row in this Google Sheet,
 * and keeps a Basketball tab and a Football tab that list only their own children.
 *
 * Set up once (README.md, step 1):
 *   1. In the Google Sheet: Extensions > Apps Script. Delete what is there, paste this file, Save.
 *   2. Choose "setup" in the function list and click Run. Approve the permissions.
 *   3. Deploy > New deployment > Select type: Web app.
 *      Execute as: Me. Who has access: Anyone. Deploy, then copy the Web app URL (ends in /exec).
 *   4. Paste that URL into site/js/config.js (endpoint) and publish the site.
 *
 * If you change this script later: Deploy > Manage deployments > Edit (pencil) >
 * Version: New version > Deploy. The URL stays the same, so the form keeps working.
 *
 * Nothing here sends data anywhere except this Sheet (and, if you fill in notifyEmail,
 * a short alert with no personal details).
 */

var SETTINGS = {
  sheetName: "Registrations",
  views: [
    { name: "Basketball", academy: "Basketball", tabColor: "#EBA900" },
    { name: "Football", academy: "Football", tabColor: "#007853" }
  ],
  // Optional. An address that gets a one-line alert for each new registration, for example
  // "academy@zariacourt.com". The alert has the reference and academy only, no personal details.
  notifyEmail: "",
  refPrefix: "ZCA-",
  timeZone: "Africa/Kigali",
  statuses: ["New", "Contacted", "Enrolled", "Not joining"]
};

// Column order in the Registrations tab. "text" columns are stored as plain text.
var COLUMNS = [
  { key: "ref", title: "Reference", width: 95, text: true },
  { key: "received", title: "Received", width: 140, format: "yyyy-mm-dd hh:mm" },
  { key: "academy", title: "Academy", width: 150, text: true },
  { key: "child_last_name", title: "Child last name", width: 150, text: true },
  { key: "child_first_name", title: "Child first name", width: 150, text: true },
  { key: "child_dob", title: "Date of birth", width: 105, format: "yyyy-mm-dd" },
  { key: "child_age", title: "Age when registered", width: 95, format: "0" },
  { key: "child_gender", title: "Girl or boy", width: 85, text: true },
  { key: "child_school", title: "School", width: 160, text: true },
  { key: "child_experience", title: "Played before", width: 115, text: true },
  { key: "child_health", title: "Health notes", width: 220, text: true },
  { key: "parent_last_name", title: "Parent last name", width: 150, text: true },
  { key: "parent_first_name", title: "Parent first name", width: 150, text: true },
  { key: "parent_relationship", title: "Relationship", width: 130, text: true },
  { key: "parent_phone", title: "Phone", width: 130, text: true },
  { key: "parent_whatsapp", title: "WhatsApp", width: 220, text: true },
  { key: "parent_email", title: "Email", width: 200, text: true },
  { key: "emergency_last_name", title: "Emergency contact last name", width: 160, text: true },
  { key: "emergency_first_name", title: "Emergency contact first name", width: 160, text: true },
  { key: "emergency_phone", title: "Emergency phone", width: 130, text: true },
  { key: "photo_consent", title: "Photos and videos OK", width: 110, text: true },
  { key: "agreed", title: "Agreed to terms", width: 100, text: true },
  { key: "lang", title: "Form language", width: 90, text: true },
  { key: "source", title: "Came from", width: 100, text: true },
  { key: "submission_id", title: "Submission ID", width: 120, text: true },
  { key: "status", title: "Status", width: 115, text: true },
  { key: "staff_notes", title: "Staff notes", width: 240, text: true }
];

// Columns the coaches see in the Basketball and Football tabs.
var VIEW_KEYS = [
  "ref", "received", "academy", "child_last_name", "child_first_name", "child_dob", "child_age",
  "child_gender", "child_school", "child_experience", "child_health", "parent_last_name",
  "parent_first_name", "parent_relationship", "parent_phone", "parent_whatsapp", "parent_email",
  "emergency_last_name", "emergency_first_name", "emergency_phone", "photo_consent", "status", "staff_notes"
];

var CHOICES = {
  academy: ["Basketball", "Football"],
  child_gender: ["Girl", "Boy"],
  child_experience: ["New", "A little", "Team or club"],
  parent_relationship: ["Mother", "Father", "Guardian", "Other family member"],
  photo_consent: ["Yes", "No"],
  lang: ["en", "rw", "fr"]
};

/* ---------------------------------------------------------------------------
   Web app
--------------------------------------------------------------------------- */

/** The form posts here. Answers { ok: true, ref } or { ok: false, error }. */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return json_({ ok: false, error: "busy" });
  }

  var result;
  var alert = null;
  try {
    var p = (e && e.parameter) || {};
    if (p.website) {
      // Spam trap: people never see this field, robots fill it in.
      result = { ok: true, ref: "" };
    } else {
      var row = readRegistration_(p);
      if (!row.ok) {
        result = { ok: false, error: "invalid", fields: row.errors };
      } else {
        var sheet = registrationsSheet_();
        var existing = findRef_(sheet, row.values.submission_id);
        if (existing) {
          result = { ok: true, ref: existing, duplicate: true };
        } else {
          row.values.ref = nextRef_();
          row.values.received = new Date();
          row.values.status = "New";
          writeRow_(sheet, row.values);
          result = { ok: true, ref: row.values.ref };
          alert = { ref: row.values.ref, academy: row.values.academy };
        }
      }
    }
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    result = { ok: false, error: "server" };
  } finally {
    lock.releaseLock();
  }

  if (alert) notify_(alert.ref, alert.academy);
  return json_(result);
}

/** Opening the Web app URL in a browser shows this. Handy to check the deployment works. */
function doGet() {
  return json_({ ok: true, service: "Zaria Court Academy registrations" });
}

/* ---------------------------------------------------------------------------
   Set up the Sheet (run once from the editor)
--------------------------------------------------------------------------- */

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error("Open this script from the Google Sheet (Extensions > Apps Script), then run setup again.");
  ss.setSpreadsheetTimeZone(SETTINGS.timeZone);

  var sheet = ss.getSheetByName(SETTINGS.sheetName);
  if (!sheet) {
    var sheets = ss.getSheets();
    var first = sheets[0];
    if (sheets.length === 1 && first.getLastRow() === 0 && first.getLastColumn() === 0) {
      first.setName(SETTINGS.sheetName);
      sheet = first;
    } else {
      sheet = ss.insertSheet(SETTINGS.sheetName, 0);
    }
  }

  var titles = COLUMNS.map(function (c) { return c.title; });
  sheet.getRange(1, 1, 1, titles.length)
    .setValues([titles])
    .setFontWeight("bold")
    .setBackground("#0A3254")
    .setFontColor("#FFFFFF")
    .setVerticalAlignment("middle")
    .setWrap(true);
  sheet.setFrozenRows(1);

  var rows = sheet.getMaxRows() - 1;
  COLUMNS.forEach(function (c, i) {
    sheet.setColumnWidth(i + 1, c.width);
    sheet.getRange(2, i + 1, rows, 1).setNumberFormat(numberFormat_(c));
  });

  var statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(SETTINGS.statuses, true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, col_("status"), rows, 1).setDataValidation(statusRule);

  SETTINGS.views.forEach(function (view) { buildView_(ss, view); });

  PropertiesService.getScriptProperties().setProperty("SHEET_ID", ss.getId());
  Logger.log("Setup done. Next: Deploy > New deployment > Web app (see the notes at the top).");
}

/** A read-only tab that lists one academy's registrations, newest first. */
function buildView_(ss, view) {
  var sh = ss.getSheetByName(view.name) || ss.insertSheet(view.name);
  sh.clear();
  var protections = sh.getProtections(SpreadsheetApp.ProtectionType.SHEET);
  protections.forEach(function (p) { p.remove(); });

  var last = letter_(COLUMNS.length);
  var source = "'" + SETTINGS.sheetName + "'!A:" + last;
  var select = VIEW_KEYS.map(function (k) { return letter_(col_(k)); }).join(",");
  var query = "select " + select +
    " where " + letter_(col_("academy")) + " contains '" + view.academy + "'" +
    " order by " + letter_(col_("received")) + " desc";
  setFormulaChecked_(sh.getRange("A1"), '=QUERY(' + source + ',"' + query + '",1)');

  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, VIEW_KEYS.length)
    .setFontWeight("bold")
    .setBackground("#0A3254")
    .setFontColor("#FFFFFF")
    .setVerticalAlignment("middle")
    .setWrap(true);
  var rows = sh.getMaxRows() - 1;
  VIEW_KEYS.forEach(function (k, i) {
    var c = COLUMNS[col_(k) - 1];
    sh.setColumnWidth(i + 1, c.width);
    if (c.format) sh.getRange(2, i + 1, rows, 1).setNumberFormat(c.format);
  });
  sh.setTabColor(view.tabColor);
  // Warn anyone who types here: these tabs are filled in automatically.
  sh.protect()
    .setDescription("Filled in automatically from the Registrations tab. Edit there instead.")
    .setWarningOnly(true);
}

/* Sets a formula. If the Sheet's region uses ; between arguments and the formula shows
   an error, tries again with ; (commas inside "quotes" are left alone). */
function setFormulaChecked_(range, formula) {
  range.setFormula(formula);
  SpreadsheetApp.flush();
  if (!/^#(ERROR|NAME|VALUE|REF|N\/A)/.test(String(range.getDisplayValue()))) return;
  range.setFormula(semicolonArgs_(formula));
  SpreadsheetApp.flush();
  if (/^#(ERROR|NAME|VALUE|REF|N\/A)/.test(String(range.getDisplayValue()))) {
    throw new Error("The " + range.getSheet().getName() + " tab could not be built. Formula: " + formula);
  }
}

function semicolonArgs_(formula) {
  var out = "";
  var quoted = false;
  for (var i = 0; i < formula.length; i++) {
    var ch = formula.charAt(i);
    if (ch === '"') quoted = !quoted;
    out += (ch === "," && !quoted) ? ";" : ch;
  }
  return out;
}

/* ---------------------------------------------------------------------------
   Reading and saving a registration
--------------------------------------------------------------------------- */

/** Checks and cleans what the form sent. Mirrors the checks in site/js/lib/rules.js. */
function readRegistration_(p) {
  var errors = [];
  var v = {};

  var academies = String(p.academy || "").split(",")
    .map(function (s) { return s.trim(); })
    .filter(function (s, i, all) { return s && all.indexOf(s) === i; });
  if (!academies.length || !academies.every(function (a) { return CHOICES.academy.indexOf(a) > -1; })) errors.push("academy");
  v.academy = academies.join(", ");

  v.child_last_name = text_(p.child_last_name, 60);
  if (!isName_(v.child_last_name)) errors.push("child_last_name");
  v.child_first_name = text_(p.child_first_name, 60);
  if (!isName_(v.child_first_name)) errors.push("child_first_name");

  var dob = readDob_(p.child_dob);
  if (!dob) errors.push("child_dob");
  v.child_dob = dob ? dob.date : "";
  v.child_age = dob ? dob.age : "";

  v.child_gender = oneOf_(p.child_gender, CHOICES.child_gender);
  if (!v.child_gender) errors.push("child_gender");
  v.child_school = text_(p.child_school, 80);
  v.child_experience = oneOf_(p.child_experience, CHOICES.child_experience);
  if (!v.child_experience) errors.push("child_experience");
  v.child_health = text_(p.child_health, 500);

  v.parent_last_name = text_(p.parent_last_name, 60);
  if (!isName_(v.parent_last_name)) errors.push("parent_last_name");
  v.parent_first_name = text_(p.parent_first_name, 60);
  if (!isName_(v.parent_first_name)) errors.push("parent_first_name");
  v.parent_relationship = oneOf_(p.parent_relationship, CHOICES.parent_relationship);
  if (!v.parent_relationship) errors.push("parent_relationship");
  v.parent_phone = phone_(p.parent_phone);
  if (!v.parent_phone) errors.push("parent_phone");
  v.parent_whatsapp = v.parent_phone ? "https://wa.me/" + v.parent_phone.slice(1) : "";
  v.parent_email = text_(p.parent_email, 120);
  if (v.parent_email && !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(v.parent_email)) errors.push("parent_email");

  v.emergency_last_name = text_(p.emergency_last_name, 60);
  if (!isName_(v.emergency_last_name)) errors.push("emergency_last_name");
  v.emergency_first_name = text_(p.emergency_first_name, 60);
  if (!isName_(v.emergency_first_name)) errors.push("emergency_first_name");
  v.emergency_phone = phone_(p.emergency_phone);
  if (!v.emergency_phone) errors.push("emergency_phone");

  v.photo_consent = oneOf_(p.photo_consent, CHOICES.photo_consent);
  if (!v.photo_consent) errors.push("photo_consent");
  if (p.agree_join !== "Yes" || p.agree_care !== "Yes" || p.agree_privacy !== "Yes") errors.push("agreements");
  v.agreed = "Yes";

  v.lang = oneOf_(p.lang, CHOICES.lang) || "en";
  v.source = String(p.source || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40) || "direct";
  v.submission_id = String(p.submission_id || "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 64);
  if (!v.submission_id) errors.push("submission_id");

  return { ok: errors.length === 0, errors: errors, values: v };
}

function writeRow_(sheet, values) {
  var r = sheet.getLastRow() + 1;
  if (r > sheet.getMaxRows()) sheet.insertRowsAfter(sheet.getMaxRows(), 200);
  var range = sheet.getRange(r, 1, 1, COLUMNS.length);
  range.setNumberFormats([COLUMNS.map(numberFormat_)]);
  range.setValues([COLUMNS.map(function (c) {
    var val = values[c.key];
    return val === undefined || val === null ? "" : val;
  })]);
  if (sheet.getRange(r, col_("status")).getDataValidation() === null) {
    sheet.getRange(r, col_("status")).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(SETTINGS.statuses, true).setAllowInvalid(false).build());
  }
}

/** The reference of an earlier save of the same registration, or "". */
function findRef_(sheet, submissionId) {
  var last = sheet.getLastRow();
  if (!submissionId || last < 2) return "";
  var hit = sheet.getRange(2, col_("submission_id"), last - 1, 1)
    .createTextFinder(submissionId)
    .matchEntireCell(true)
    .findNext();
  return hit ? String(sheet.getRange(hit.getRow(), col_("ref")).getValue()) : "";
}

/** ZCA-0001, ZCA-0002, ... Never reused, even if rows are deleted. */
function nextRef_() {
  var props = PropertiesService.getScriptProperties();
  var n = Number(props.getProperty("NEXT_REF") || "1");
  props.setProperty("NEXT_REF", String(n + 1));
  var digits = String(n);
  while (digits.length < 4) digits = "0" + digits;
  return SETTINGS.refPrefix + digits;
}

function notify_(ref, academy) {
  if (!SETTINGS.notifyEmail) return;
  try {
    var url = SpreadsheetApp.openById(sheetId_()).getUrl();
    MailApp.sendEmail({
      to: SETTINGS.notifyEmail,
      subject: "New academy registration " + ref + " (" + academy + ")",
      body: "A new registration (" + ref + ") arrived for: " + academy + ".\n\n" +
        "Open the Sheet to see it:\n" + url + "\n\n" +
        "This email has no personal details on purpose."
    });
  } catch (err) {
    console.error("Alert email failed: " + err);
  }
}

/* ---------------------------------------------------------------------------
   Helpers
--------------------------------------------------------------------------- */

function registrationsSheet_() {
  var sh = SpreadsheetApp.openById(sheetId_()).getSheetByName(SETTINGS.sheetName);
  if (!sh) throw new Error("No Registrations tab. Run setup() first.");
  return sh;
}

function sheetId_() {
  var id = PropertiesService.getScriptProperties().getProperty("SHEET_ID");
  if (id) return id;
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) return ss.getId();
  throw new Error("Run setup() first.");
}

function col_(key) {
  for (var i = 0; i < COLUMNS.length; i++) if (COLUMNS[i].key === key) return i + 1;
  throw new Error("Unknown column " + key);
}

function letter_(n) {
  var s = "";
  while (n > 0) {
    var m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function numberFormat_(c) { return c.text ? "@" : (c.format || "General"); }

/** Plain text, one line, cut to max. Leading = + - @ are dropped, so neither the Sheet nor
    Excel (after a CSV download) can ever treat what a visitor typed as a formula. */
function text_(value, max) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[=+\-@\s]+/, "")
    .slice(0, max);
}

function isName_(s) { return s.length >= 2 && /[^\s\d\W_]|[À-￿]/.test(s); }

function oneOf_(value, list) {
  var s = String(value == null ? "" : value).trim();
  return list.indexOf(s) > -1 ? s : "";
}

function phone_(value) {
  var s = String(value || "").trim();
  if (!/^\+[1-9]\d{7,14}$/.test(s)) return "";
  if (s.indexOf("+250") === 0 && !/^\+2507\d{8}$/.test(s)) return "";
  return s;
}

/** "2016-04-12" -> { date, age } using today's date in Kigali, or null. */
function readDob_(iso) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return null;
  var y = +m[1], mo = +m[2], d = +m[3];
  var date = new Date(y, mo - 1, d, 12);
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null;
  var today = Utilities.formatDate(new Date(), SETTINGS.timeZone, "yyyy-MM-dd").split("-").map(Number);
  var age = today[0] - y;
  if (today[1] < mo || (today[1] === mo && today[2] < d)) age -= 1;
  if (age < 0 || age > 25) return null;
  return { date: date, age: age };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------------------------------------------------------------------------
   Optional check from the editor: adds one row marked TEST. Delete the row afterwards.
--------------------------------------------------------------------------- */
function addTestRegistration() {
  var out = doPost({
    parameter: {
      submission_id: "test-" + new Date().getTime(),
      academy: "Football",
      child_last_name: "TEST",
      child_first_name: "Child (delete me)",
      child_dob: "2016-04-12",
      child_gender: "Girl",
      child_experience: "New",
      parent_last_name: "TEST",
      parent_first_name: "Parent",
      parent_relationship: "Mother",
      parent_phone: "+250781234567",
      emergency_last_name: "TEST",
      emergency_first_name: "Contact",
      emergency_phone: "+250731234567",
      photo_consent: "No",
      agree_join: "Yes",
      agree_care: "Yes",
      agree_privacy: "Yes",
      lang: "en",
      source: "test"
    }
  });
  Logger.log(out.getContent());
}
