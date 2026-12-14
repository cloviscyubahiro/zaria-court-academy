/* Settings for the Zaria Court Academy registration page.

   endpoint
     The Google Apps Script "Web app" URL that saves registrations to the Google Sheet.
     It ends in /exec. See README.md, step 1.
     While it is empty the page runs in preview mode: a yellow line says so and nothing is saved.

   defaultLang
     Language shown first: "en", "rw" or "fr". People can switch at the top of the page,
     and a link can choose one, for example ?lang=rw.

   minAge, maxAge
     A sanity check on the date of birth, to catch slips such as choosing this year.
     They are not the academy's age groups, and the page never shows them. */
window.ZCA_CONFIG = {
  endpoint: "https://script.google.com/macros/s/AKfycbxF1RAzWeGj20eI2TVjCcof3AKJFGuODeKHuycvkiOqseJ1OuI79h53o7hi-BkYPM99_w/exec",
  defaultLang: "en",
  minAge: 2,
  maxAge: 20,
  timeoutMs: 25000
};
