# Zaria Court Academy: registration form and QR code

Parents scan the QR code, choose **Basketball**, **Football** or both, and register their child on their phone in English, Kinyarwanda or French. Each registration lands as a new row in a Google Sheet that the academy team owns.

```
site/          the web page (this is what goes online)
apps-script/   Code.gs, the small Google script that saves registrations into the Sheet
qr/            the QR code (SVG for print, PNG) and make_qr.py to make new ones
tests/         checks for the rules, the wording and the Google script (npm test)
```

The page follows the Zaria Court Brand Guidelines (navy, red, green, yellow; Brandon Grotesque headlines; Akkurat body text, with Hanken Grotesk as the stand-in) and The Core Four: "Play here." as the line, same words every time, no exclamation marks, and nothing promised that the academy has not confirmed (no fees, ages or training times on the page).

---

## Step 1. Make the Google Sheet (about 10 minutes)

Use a **Zaria Court Google account**, not a personal one, so the registrations belong to Zaria.

1. Create a new blank Google Sheet. Name it **Zaria Court Academy registrations**.
2. **Extensions > Apps Script.** Delete the code that is there, paste everything from `apps-script/Code.gs`, click **Save**.
3. In the function list at the top, choose **setup**, click **Run**, and approve the permissions Google asks for.
   The Sheet now has three tabs: **Registrations**, **Basketball** and **Football**.
4. **Deploy > New deployment.** Click the gear and choose **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
   Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).
5. Check it: open that URL in a browser. It should say `{"ok":true,"service":"Zaria Court Academy registrations"}`.

Optional: to get a short email for each new registration, put an address in `notifyEmail` near the top of `Code.gs`, save, then **Deploy > Manage deployments > Edit > Version: New version > Deploy**. The email has the reference and the academy only, no personal details.

## Step 2. Connect the page to the Sheet

Open `site/js/config.js` and paste the Web app URL between the quotes:

```js
endpoint: "https://script.google.com/macros/s/XXXXXXXX/exec",
```

While `endpoint` is empty the page runs in **preview mode**: a yellow line says so and nothing is saved.

## Step 3. Put the page online (Netlify)

Either way works:

- **Drag and drop:** go to app.netlify.com/drop and drag the **site** folder onto the page.
- **From GitHub:** put this whole folder in a repository and connect it in Netlify. `netlify.toml` tells Netlify to publish the `site` folder.

Then in Netlify: **Project configuration > Change project name** and use **zariacourtacademy**, so the address is
**https://zariacourtacademy.netlify.app**, which is what the QR code opens. (If that name is taken, pick another and remake the QR code, Step 5.)

The `site/_headers` file adds security headers, including a rule that the page may only send data to Google's Apps Script.

Netlify's free plan counts each new deploy against its monthly credits, so group your changes into one deploy rather than many small ones.

## Step 4. Test once before printing

1. Open the address on your phone, fill in the form with made-up details (for example "TEST child") and send it.
2. A row should appear in the **Registrations** tab, with a reference like ZCA-0001, and in the Basketball or Football tab.
3. Delete the test row. (References keep counting up, so the next real one is ZCA-0002. That is fine.)

## Step 5. The QR code

`qr/zaria-court-academy-qr.svg` is for print (it stays sharp at any size); `qr/zaria-court-academy-qr.png` is 2450 px for documents and screens.

It opens `https://zariacourtacademy.netlify.app/?src=qr`. It uses the approved Zaria QR style (version 6, error correction H, navy modules, Zaria symbol in the centre) and decodes in tests down to 110 px wide, blurred or photographed at an angle. Keep the white border around it. As a rule of thumb, make it a tenth of the distance people scan from: on a wall sign read from a metre away, 10 cm or more.

Give every place a QR code goes its own `src`, so the Sheet's **Came from** column shows which ones bring registrations:

```
pip install segno
python qr/make_qr.py "https://zariacourtacademy.netlify.app/?src=reception" --name academy-qr-reception --mask 6
```

The same works for links: put `https://zariacourtacademy.netlify.app/?src=instagram` in the Instagram bio, `?src=whatsapp` in the WhatsApp Community. Add `&lang=rw` to open the form in Kinyarwanda.

---

## Using the Sheet

- **Registrations:** every registration, one row per child. The team updates **Status** (New, Contacted, Enrolled, Not joining) and **Staff notes** here.
- **Basketball** and **Football:** filled in automatically, newest first, for each coach. Do not type in them (Google shows a warning if you try); edit the Registrations tab instead.
- **WhatsApp** column: tap the link to open a chat with the parent.
- **Photos and videos OK:** check this before posting any photo or video of a child. If a parent changes their mind, update it and take the posts down.
- Share the Sheet only with the academy team and coaches. It holds children's details, including health notes.

## Social icons and the Join button

**Follow us on social media** icons (X, Instagram, LinkedIn) appear in two places: at the bottom of the form page, in the navy footer, and on the thank-you screen after sending. The footer row is hidden on the thank-you screen, so parents never see the icons twice. The thank-you screen also has a **Join Inside Zaria Court Kigali** button. All the links live in `site/js/config.js`, and both icon rows use the same ones:

```js
communityUrl: "https://chat.whatsapp.com/GCa3ijAoQjiJH2ECfGd9P0",  // Inside Zaria Court Kigali (WhatsApp)
social: {
  x: "https://x.com/zariacourt",
  instagram: "https://www.instagram.com/zariacourtrw/",
  linkedin: "https://www.linkedin.com/company/zaria-court/"
}
```

An empty link hides its button or icon. The X, Instagram and LinkedIn links are the ones on zariacourt.com.

### The icon files

The icons in `site/img/social/` are the networks' own files, downloaded on 14 December 2026:

| Files (thank-you card, footer) | Source |
|---|---|
| `x-black.png`, `x-white.svg` | X brand toolkit, about.x.com/en/who-we-are/brand-toolkit ("X logo" download) |
| `instagram-black.svg`, `instagram-white.png` | Instagram brand resources, meta.com/brand/resources/instagram/instagram-brand ("Logo pack", static glyph) |
| `linkedin-blue.png`, `linkedin-white.png` | LinkedIn brand downloads, brand.linkedin.com/downloads ("[in] Logo") |

They are used as supplied: no frame around them, and no recolouring, cropping or redrawing. The large PNGs were only scaled down to web size, keeping their proportions. The black and blue versions sit on the white card and the white versions in the navy footer. For LinkedIn, use only the [in] logo, not the full LinkedIn logo.

TikTok is left out on purpose. TikTok's developer guidelines, where its logo files are, say its logos can't be used without TikTok's written permission. If Zaria gets that permission and has a TikTok account, add TikTok's official icon to both icon rows in `index.html` and a `tiktok` link in `config.js`.

## Before launch: please confirm with Zaria

1. **The three agreements and the "How we use these details" text** (in `site/js/i18n.js`): first aid and medical help, photos and videos, and how long details are kept.
2. **Data protection.** Rwanda's Law No. 058/2021 asks for a parent's or guardian's consent before a child's details are used (the form collects it), and personal data stored outside Rwanda (Google's servers are) needs Zaria's registration with the NCSA to cover storage abroad. Check with whoever handles Zaria's data registration.
3. **Kinyarwanda and French.** A native speaker should read both before the QR goes up.
4. **Font licence.** Confirm Zaria's Brandon Grotesque licence covers use on a website (the same question as for the guest directory).

## Changing things

- Words, in all three languages: `site/js/i18n.js` (every language must keep the same keys; `npm test` checks).
- Settings: `site/js/config.js` (Sheet URL, first language, Join link, social links).
- Footer (logo, address, website, copyright): the end of `site/index.html`. The year updates by itself.
- If the site moves to another address (for example academy.zariacourt.com), change the two `zariacourtacademy.netlify.app` addresses at the top of `site/index.html` (the `canonical` and `og:url` lines, used for link previews on WhatsApp and social media) and remake the QR code.
- Sheet columns, statuses, alert email: the top of `apps-script/Code.gs`. After any change there, make a **New version** of the deployment (Deploy > Manage deployments > Edit).

## If something goes wrong

- **The form says "Something went wrong on our side":** open the Web app URL in a browser (Step 1, point 5). If it does not show `"ok":true`, check that the deployment's access is **Anyone** and that you made a new version after editing the script.
- **"Anyone" is missing in the deployment options:** the Google Workspace admin has switched it off. Ask them to allow it for this script.
- **A parent's internet drops while sending:** they can press Send again. Each registration carries an id, so the Sheet never saves the same one twice.

## Tests

Needs Node.js 20 or newer: `npm test` runs the checks for phone numbers, dates, the wording rules and the Google script.
