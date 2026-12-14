/* Settings for the Zaria Court Academy registration page.

   endpoint
     The Google Apps Script "Web app" URL that saves registrations to the Google Sheet.
     It ends in /exec. See README.md, step 1.
     While it is empty the page runs in preview mode: a yellow line says so and nothing is saved.

   defaultLang
     Language shown first: "en", "rw" or "fr". People can switch at the top of the page,
     and a link can choose one, for example ?lang=rw.

   communityUrl
     The invite link for "Join Inside Zaria Court Kigali" on the thank-you screen:
     Zaria Court's WhatsApp community, the same link as on the vendor menus page.
     While it is empty the button is hidden.

   social
     Zaria Court's pages, shown as icons at the bottom of the form and on the thank-you
     screen. An empty one is hidden in both places.
     The icons in img/social/ are the networks' own files (see README.md). Use them as
     they are: no recolouring, cropping or redrawing.

   minAge, maxAge
     A sanity check on the date of birth, to catch slips such as choosing this year.
     They are not the academy's age groups, and the page never shows them. */
window.ZCA_CONFIG = {
  endpoint: "https://script.google.com/macros/s/AKfycbxF1RAzWeGj20eI2TVjCcof3AKJFGuODeKHuycvkiOqseJ1OuI79h53o7hi-BkYPM99_w/exec",
  defaultLang: "en",
  communityUrl: "https://chat.whatsapp.com/GCa3ijAoQjiJH2ECfGd9P0",
  social: {
    x: "https://x.com/zariacourt",
    instagram: "https://www.instagram.com/zariacourtrw/",
    linkedin: "https://www.linkedin.com/company/zaria-court/"
  },
  minAge: 2,
  maxAge: 20,
  timeoutMs: 25000
};
