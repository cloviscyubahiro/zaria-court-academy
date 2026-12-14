/* Zaria Court Academy registration: page behaviour.
   Needs js/config.js (ZCA_CONFIG), js/i18n.js (ZCA_I18N) and js/lib/rules.js (ZCA_RULES).

   1. Setup and helpers
   2. Language
   3. Date of birth
   4. Checks and error messages
   5. Sending
   6. Done view, links and "register another child"
   7. Start */
(function () {
  "use strict";

  /* 1. Setup and helpers ----------------------------------------------------- */
  var CFG = window.ZCA_CONFIG || {};
  var STR = window.ZCA_I18N;
  var R = window.ZCA_RULES;
  var LANGS = ["en", "rw", "fr"];
  var LANG_KEY = "zca-lang";

  var form = document.getElementById("reg");
  if (!form || !STR || !R) return;

  var formView = byId("form-view");
  var doneView = byId("done-view");
  var summary = byId("summary");
  var summaryList = byId("summary-list");
  var sendBtn = byId("send");
  var sendError = byId("send-error");
  var againNote = byId("again-note");

  var state = {
    lang: "en",
    errors: [],              // [{ id, key }] in page order
    sendErrorKey: "",
    sending: false,
    submissionId: R.makeId(),
    done: null               // last saved registration, so the done view can change language
  };

  function byId(id) { return document.getElementById(id); }

  function each(list, fn) { Array.prototype.forEach.call(list, fn); }

  function t(key, vars) {
    var table = STR[state.lang] || STR.en;
    var s = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : STR.en[key];
    if (s == null) return "";
    return vars ? R.fmt(s, vars) : s;
  }

  function value(name) {
    var el = form.elements[name];
    return el && typeof el.value === "string" ? el.value : "";
  }

  function checkedValues(name) {
    var out = [];
    each(form.querySelectorAll('input[name="' + name + '"]'), function (input) {
      if (input.checked) out.push(input.value);
    });
    return out;
  }

  function radio(name) { return checkedValues(name)[0] || ""; }

  /* Labels around radios, checkboxes and academy cards get "is-on" when ticked.
     (CSS :has() would do this too, but not every phone browser supports it yet.) */
  function syncChoices() {
    each(form.querySelectorAll(".sport, .option"), function (label) {
      var input = label.querySelector("input");
      label.classList.toggle("is-on", !!(input && input.checked));
    });
  }

  /* 2. Language -------------------------------------------------------------- */
  function firstLang() {
    var asked = "";
    try { asked = (new URLSearchParams(window.location.search).get("lang") || "").toLowerCase(); } catch (e) { /* old browser */ }
    if (LANGS.indexOf(asked) > -1) return asked;
    try {
      var saved = window.localStorage.getItem(LANG_KEY);
      if (LANGS.indexOf(saved) > -1) return saved;
    } catch (e) { /* storage blocked */ }
    return LANGS.indexOf(CFG.defaultLang) > -1 ? CFG.defaultLang : "en";
  }

  function setLang(lang, remember) {
    state.lang = lang;
    document.documentElement.lang = lang;
    document.title = t("pageTitle");

    each(document.querySelectorAll("[data-i18n]"), function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    each(document.querySelectorAll("[data-i18n-aria]"), function (el) {
      el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria")));
    });
    each(document.querySelectorAll(".lang__btn"), function (btn) {
      btn.setAttribute("aria-pressed", String(btn.getAttribute("data-lang") === lang));
    });

    fillDob();
    showAge();
    state.errors.forEach(function (err) { paintError(spec(err.id), err.key); });
    paintSummary();
    if (state.sendErrorKey) showSendError(state.sendErrorKey);
    paintSendButton();
    if (state.done) paintDone(state.done);

    if (remember) {
      try { window.localStorage.setItem(LANG_KEY, lang); } catch (e) { /* storage blocked */ }
    }
  }

  /* 3. Date of birth --------------------------------------------------------- */
  function option(text, val) {
    var o = document.createElement("option");
    o.value = val;
    o.textContent = text;
    return o;
  }

  function fillDob() {
    var day = byId("dob-day");
    var month = byId("dob-month");
    var year = byId("dob-year");
    var keep = [day.value, month.value, year.value];
    var thisYear = new Date().getFullYear();
    var newest = thisYear - (CFG.minAge == null ? 2 : CFG.minAge);
    var oldest = thisYear - (CFG.maxAge == null ? 20 : CFG.maxAge) - 1;

    day.textContent = "";
    day.appendChild(option(t("dobDay"), ""));
    for (var d = 1; d <= 31; d++) day.appendChild(option(String(d), String(d)));

    month.textContent = "";
    month.appendChild(option(t("dobMonth"), ""));
    t("months").forEach(function (name, i) { month.appendChild(option(name, String(i + 1))); });

    year.textContent = "";
    year.appendChild(option(t("dobYear"), ""));
    for (var y = newest; y >= oldest; y--) year.appendChild(option(String(y), String(y)));

    day.value = keep[0];
    month.value = keep[1];
    year.value = keep[2];
  }

  function dob() {
    return R.checkDob(value("dob_day"), value("dob_month"), value("dob_year"),
      R.todayISO(), CFG.minAge, CFG.maxAge);
  }

  function showAge() {
    var d = dob();
    byId("dob-age").textContent = d.ok ? t("ageToday", { age: d.age }) : "";
  }

  /* 4. Checks and error messages --------------------------------------------- */
  function required(name, key) { return function () { return R.isName(value(name)) ? "" : key; }; }
  function ticked(id, key) { return function () { return byId(id).checked ? "" : key; }; }
  function chosen(name, key) { return function () { return radio(name) ? "" : key; }; }

  // In page order. box: the element that turns red. focus: where the summary link goes.
  var FIELDS = [
    { id: "academy", box: "f-academy", focus: "academy-basketball",
      check: function () { return checkedValues("academy").length ? "" : "errAcademy"; } },
    { id: "child-last", box: "f-child-last", focus: "child-last", check: required("child_last_name", "errChildLast") },
    { id: "child-first", box: "f-child-first", focus: "child-first", check: required("child_first_name", "errChildFirst") },
    { id: "dob", box: "f-dob", focus: "dob-day",
      check: function () { var d = dob(); return d.ok ? "" : (d.reason === "missing" ? "errDobMissing" : "errDobInvalid"); } },
    { id: "gender", box: "f-gender", focus: "gender-girl", check: chosen("child_gender", "errGender") },
    { id: "experience", box: "f-experience", focus: "exp-new", check: chosen("child_experience", "errExperience") },
    { id: "parent-last", box: "f-parent-last", focus: "parent-last", check: required("parent_last_name", "errParentLast") },
    { id: "parent-first", box: "f-parent-first", focus: "parent-first", check: required("parent_first_name", "errParentFirst") },
    { id: "parent-rel", box: "f-parent-rel", focus: "parent-rel",
      check: function () { return value("parent_relationship") ? "" : "errRelationship"; } },
    { id: "parent-phone", box: "f-parent-phone", focus: "parent-phone",
      check: function () {
        var p = R.normalizePhone(value("parent_phone"));
        return p.ok ? "" : (p.reason === "missing" ? "errPhoneMissing" : "errPhoneFormat");
      } },
    { id: "parent-email", box: "f-parent-email", focus: "parent-email",
      check: function () { var v = R.cleanText(value("parent_email")); return !v || R.isEmail(v) ? "" : "errEmail"; } },
    { id: "em-last", box: "f-em-last", focus: "em-last", check: required("emergency_last_name", "errEmLast") },
    { id: "em-first", box: "f-em-first", focus: "em-first", check: required("emergency_first_name", "errEmFirst") },
    { id: "em-phone", box: "f-em-phone", focus: "em-phone",
      check: function () {
        var p = R.normalizePhone(value("emergency_phone"));
        if (!p.ok) return p.reason === "missing" ? "errEmPhoneMissing" : "errPhoneFormat";
        var mine = R.normalizePhone(value("parent_phone"));
        return mine.ok && mine.e164 === p.e164 ? "errEmPhoneSame" : "";
      } },
    { id: "photos", box: "f-photos", focus: "photo-yes", check: chosen("photo_consent", "errPhotos") },
    { id: "agree-join", box: "f-agree-join", focus: "agree-join", check: ticked("agree-join", "errAgreeJoin") },
    { id: "agree-care", box: "f-agree-care", focus: "agree-care", check: ticked("agree-care", "errAgreeCare") },
    { id: "agree-privacy", box: "f-agree-privacy", focus: "agree-privacy", check: ticked("agree-privacy", "errAgreePrivacy") }
  ];

  function spec(id) {
    for (var i = 0; i < FIELDS.length; i++) if (FIELDS[i].id === id) return FIELDS[i];
    return null;
  }

  function errorIndex(id) {
    for (var i = 0; i < state.errors.length; i++) if (state.errors[i].id === id) return i;
    return -1;
  }

  function setDescribedBy(el, errorId, on) {
    var base = el.getAttribute("data-describedby");
    if (base === null) {
      base = el.getAttribute("aria-describedby") || "";
      el.setAttribute("data-describedby", base);
    }
    var ids = base ? base.split(/\s+/) : [];
    if (on) ids.push(errorId);
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
  }

  /* Shows or clears one field's message. Fieldsets carry the message for their group
     (as GOV.UK does); single inputs carry it themselves. */
  function paintError(field, key) {
    var box = byId(field.box);
    var msgId = field.box + "-error";
    var msg = byId(msgId);
    var isGroup = box.tagName === "FIELDSET";
    var controls = box.querySelectorAll("input, select, textarea");
    var target = isGroup ? [box] : controls;

    if (!key) {
      box.classList.remove("field--error");
      if (msg) msg.parentNode.removeChild(msg);
      each(target, function (el) { setDescribedBy(el, msgId, false); });
      each(controls, function (el) { el.removeAttribute("aria-invalid"); });
      return;
    }

    if (!msg) {
      msg = document.createElement("p");
      msg.className = "field__error";
      msg.id = msgId;
      var before = box.querySelector(".sports, .options, .dob, .input, .select, .option--check");
      box.insertBefore(msg, before);
    }
    msg.textContent = "";
    var prefix = document.createElement("span");
    prefix.className = "vh";
    prefix.textContent = t("errorPrefix") + " ";
    msg.appendChild(prefix);
    msg.appendChild(document.createTextNode(t(key)));

    box.classList.add("field--error");
    each(target, function (el) { setDescribedBy(el, msgId, true); });
    if (!isGroup) each(controls, function (el) { el.setAttribute("aria-invalid", "true"); });
  }

  function paintSummary() {
    summaryList.textContent = "";
    if (!state.errors.length) {
      summary.hidden = true;
      return;
    }
    state.errors.forEach(function (err) {
      var field = spec(err.id);
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = "#" + field.focus;
      a.textContent = t(err.key);
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        var el = byId(field.focus);
        byId(field.box).scrollIntoView({ block: "center" });
        el.focus({ preventScroll: true });
      });
      li.appendChild(a);
      summaryList.appendChild(li);
    });
    summary.hidden = false;
  }

  function checkAll() {
    state.errors = [];
    FIELDS.forEach(function (field) {
      var key = field.check();
      if (key) state.errors.push({ id: field.id, key: key });
      paintError(field, key);
    });
    paintSummary();
    return state.errors.length === 0;
  }

  /* After a submit with errors, fields that were wrong are checked again as people fix them.
     Fields nobody has been warned about stay quiet while people type. */
  function recheckShown() {
    if (!state.errors.length) return;
    state.errors.slice().forEach(function (err) {
      var field = spec(err.id);
      var key = field.check();
      var i = errorIndex(err.id);
      if (key) state.errors[i].key = key;
      else state.errors.splice(i, 1);
      paintError(field, key);
    });
    paintSummary();
  }

  function onEdit(ev) {
    syncChoices();
    if (ev.target && /^dob-/.test(ev.target.id || "")) showAge();
    recheckShown();
  }

  /* 5. Sending -------------------------------------------------------------- */
  function payload() {
    var d = dob();
    return {
      submission_id: state.submissionId,
      academy: checkedValues("academy").join(", "),
      child_last_name: R.cleanText(value("child_last_name"), 60),
      child_first_name: R.cleanText(value("child_first_name"), 60),
      child_dob: d.iso,
      child_age: String(d.age),
      child_gender: radio("child_gender"),
      child_school: R.cleanText(value("child_school"), 80),
      child_experience: radio("child_experience"),
      child_health: R.cleanText(value("child_health"), 500),
      parent_last_name: R.cleanText(value("parent_last_name"), 60),
      parent_first_name: R.cleanText(value("parent_first_name"), 60),
      parent_relationship: value("parent_relationship"),
      parent_phone: R.normalizePhone(value("parent_phone")).e164,
      parent_email: R.cleanText(value("parent_email"), 120),
      emergency_last_name: R.cleanText(value("emergency_last_name"), 60),
      emergency_first_name: R.cleanText(value("emergency_first_name"), 60),
      emergency_phone: R.normalizePhone(value("emergency_phone")).e164,
      photo_consent: radio("photo_consent"),
      agree_join: "Yes",
      agree_care: "Yes",
      agree_privacy: "Yes",
      lang: state.lang,
      source: R.cleanSource(new URLSearchParams(window.location.search).get("src")) || "direct",
      website: value("website")
    };
  }

  /* Posts to the Google Apps Script web app. Resolves to { ok, ref } or { ok: false, kind }. */
  function send(data) {
    if (!CFG.endpoint) {
      // Preview mode: nothing is saved.
      return new Promise(function (resolve) {
        window.setTimeout(function () { resolve({ ok: true, ref: "ZCA-PREVIEW" }); }, 700);
      });
    }
    var body = new URLSearchParams();
    Object.keys(data).forEach(function (k) { body.append(k, data[k]); });
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? window.setTimeout(function () { ctrl.abort(); }, CFG.timeoutMs || 25000) : 0;

    return window.fetch(CFG.endpoint, {
      method: "POST",
      body: body,
      redirect: "follow",
      credentials: "omit",
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return null; });
    }).then(function (json) {
      window.clearTimeout(timer);
      if (json && json.ok) return { ok: true, ref: String(json.ref || "") };
      return { ok: false, kind: "server" };
    }, function () {
      window.clearTimeout(timer);
      return { ok: false, kind: "network" };
    });
  }

  function paintSendButton() {
    var label = sendBtn.querySelector(".btn__label");
    label.textContent = t(state.sending ? "sending" : "submit");
    var spin = sendBtn.querySelector(".spinner");
    if (state.sending && !spin) {
      spin = document.createElement("span");
      spin.className = "spinner";
      spin.setAttribute("aria-hidden", "true");
      sendBtn.insertBefore(spin, label);
    } else if (!state.sending && spin) {
      spin.parentNode.removeChild(spin);
    }
  }

  function setSending(on) {
    state.sending = on;
    sendBtn.setAttribute("aria-disabled", on ? "true" : "false");
    paintSendButton();
  }

  function showSendError(key) {
    state.sendErrorKey = key;
    sendError.textContent = t(key);
    sendError.hidden = false;
  }

  function hideSendError() {
    state.sendErrorKey = "";
    sendError.hidden = true;
    sendError.textContent = "";
  }

  function onSubmit(ev) {
    ev.preventDefault();
    if (state.sending) return;
    hideSendError();
    againNote.hidden = true;

    if (!checkAll()) {
      summary.focus();
      return;
    }

    var data = payload();
    setSending(true);
    // The hidden "website" field is a trap for spam robots. People never see it.
    var job = data.website ? Promise.resolve({ ok: true, ref: "" }) : send(data);
    job.then(function (res) {
      setSending(false);
      if (res.ok) {
        // Names are shown last name first, the same order as the form.
        showDone({
          name: data.parent_last_name + " " + data.parent_first_name,
          child: data.child_last_name + " " + data.child_first_name,
          gender: data.child_gender,
          academies: data.academy.split(", "),
          phone: R.formatPhone(data.parent_phone),
          ref: res.ref
        });
      } else {
        showSendError(res.kind === "network" ? "errNetwork" : "errServer");
        sendBtn.focus();
      }
    });
  }

  /* 6. Done view, links and "register another child" ------------------------- */

  /* Only plain https links from config.js are used. */
  function safeUrl(url) {
    var s = String(url || "").trim();
    return /^https:\/\/[^\s"'<>]+$/.test(s) ? s : "";
  }

  /* "Join Inside Zaria Court Kigali" and the social icons. Anything without a link stays hidden. */
  function setupLinks() {
    var join = byId("community-link");
    var joinUrl = safeUrl(CFG.communityUrl);
    if (joinUrl) {
      join.href = joinUrl;
      join.hidden = false;
    }
    // Two rows use the same links: one on the thank-you screen, one in the footer.
    var social = CFG.social || {};
    each(document.querySelectorAll(".social"), function (block) {
      var shown = 0;
      each(block.querySelectorAll("[data-network]"), function (item) {
        var url = safeUrl(social[item.getAttribute("data-network")]);
        if (!url) return;
        item.querySelector("a").href = url;
        item.hidden = false;
        shown += 1;
      });
      block.hidden = shown === 0;
    });
  }
  function paintDone(info) {
    var names = info.academies.map(function (a) { return t(a === "Basketball" ? "inBasketball" : "inFootball"); });
    byId("done-title").textContent = t("doneTitle", { name: info.name });
    byId("done-registered").textContent = t("doneRegistered" + info.gender, {
      child: info.child,
      academies: names.join(t("academyJoin"))
    });
    byId("done-ref").textContent = info.ref;
    byId("done-ref-row").hidden = !info.ref;
    byId("done-next").textContent = t("nextBody", { phone: info.phone });
  }

  function showDone(info) {
    state.done = info;
    paintDone(info);
    document.body.classList.add("is-done");
    formView.hidden = true;
    doneView.hidden = false;
    window.scrollTo(0, 0);
    byId("done-title").focus();
  }

  /* Keeps the parent and emergency contact; clears the child, the academy and the agreements. */
  function resetForNextChild() {
    ["academy", "child_gender", "child_experience", "photo_consent"].forEach(function (name) {
      each(form.querySelectorAll('input[name="' + name + '"]'), function (input) { input.checked = false; });
    });
    ["child_last_name", "child_first_name", "child_school", "child_health", "dob_day", "dob_month", "dob_year"].forEach(function (name) {
      form.elements[name].value = "";
    });
    ["agree-join", "agree-care", "agree-privacy"].forEach(function (id) { byId(id).checked = false; });
    state.errors = [];
    FIELDS.forEach(function (field) { paintError(field, ""); });
    paintSummary();
    hideSendError();
    syncChoices();
    showAge();
    state.submissionId = R.makeId();
  }

  function registerAnother() {
    resetForNextChild();
    state.done = null;
    document.body.classList.remove("is-done");
    doneView.hidden = true;
    formView.hidden = false;
    againNote.hidden = false;
    window.scrollTo(0, 0);
    againNote.focus();
  }

  /* 7. Start ----------------------------------------------------------------- */
  if (!CFG.endpoint) byId("preview-note").hidden = false;
  byId("year").textContent = String(new Date().getFullYear());
  setupLinks();
  setLang(firstLang(), false);
  syncChoices();

  each(document.querySelectorAll(".lang__btn"), function (btn) {
    btn.addEventListener("click", function () { setLang(btn.getAttribute("data-lang"), true); });
  });
  form.addEventListener("input", onEdit);
  form.addEventListener("change", onEdit);
  form.addEventListener("submit", onSubmit);
  byId("another").addEventListener("click", registerAnother);
}());
