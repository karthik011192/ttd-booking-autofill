# Pilgrim Autofill for TTD (Unofficial)

A small Chrome extension for people who book with Tirumala Tirupati Devasthanams (TTD) often. It:

1. **Fills your saved pilgrim details** (names, ages, gender, ID proof, contact) on TTD's online services portal.
2. **Guided paste** for the main booking site, where TTD only accepts input from a person. Click a box and its detail is copied for you; press Cmd+V (Ctrl+V on Windows) to paste it. There is also a copy panel.
3. **Checks your saved details** for slips such as a mistyped Aadhaar number, before booking day.
4. **Alerts you to new TTD announcements**, and reminds you shortly before a booking window opens.

> **Not affiliated with, endorsed by, or connected to TTD.** It only helps you fill forms. You log in, type the CAPTCHA and OTP, and press every button yourself.

![The copy panel with guided paste turned on](store/screenshot-1-copy-panel.png)

## Where filling works

| Site | What the extension does |
| --- | --- |
| `tirupatibalaji.ap.gov.in` (online services portal, e.g. Srivani Break Darshan pilgrim details) | Fills empty fields when you click Fill now |
| `ttdevasthanams.ap.gov.in` (main booking site: ₹300 darshan, rooms, sevas, Seva e-DIP) | Doesn't fill. Its forms ignore input that doesn't come from a person, so use guided paste or the copy panel |

### Why the main site isn't filled

Browsers mark every keystroke and click with a flag, `isTrusted`, that is `true` only for real user input. TTD's form code ignores changes where it's `false`, which is the case for anything a script produces. This is deliberate on TTD's side, to stop automated booking. The extension respects it and sends nothing to that site. With guided paste you make every click and every paste yourself; the extension only puts the matching detail on your clipboard.

## What it never does

- Click any button: Continue, Submit, Book, Pay, Get OTP.
- Read or fill CAPTCHA, OTP, password, card or UPI fields.
- Change a field you clicked or typed in, or move your cursor.
- Send your details anywhere. Everything stays in your browser (see [PRIVACY.md](PRIVACY.md)).

Press **Esc** on a page to pause it there until you click **Fill now**.

## Install

**From the Chrome Web Store:** [Add Pilgrim Autofill for TTD to Chrome](https://chromewebstore.google.com/detail/pilgrim-autofill-for-ttd/naoaonacohaepicmpadmdhamakjplaol).

**From source:**

1. Download this repository (Code → Download ZIP) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the unzipped folder.

Works in Chrome, Edge, Brave and Arc (version 116 or newer).

## Set up

Click the extension icon, then **Edit pilgrims and settings**.

- **Pilgrim groups:** one group per party (e.g. Family, Parents). Enter names exactly as on the ID.
- **Contact / donor details:** email, mobile, address, PAN (donations), gothram (sevas).
- **Announcement alerts:** how often to check, how early to remind you, and which topics to follow (`all` for everything).

Pick the group you're booking for from the popup before you start.

## Using it

- **Online services portal:** open the pilgrim details page. Click **Fill now** (or press Alt+Shift+F) and empty fields fill in; then type the CAPTCHA and continue yourself. If you want it to fill as soon as the page appears, turn on "Also fill when the page loads" in the popup.
- **Main booking site:** click the extension icon, then **Open copy panel**. It stays beside the page. Turn on **Guided paste**, click an empty box on the form and press Cmd+V (Ctrl+V on Windows), then move to the next box. It turns off after 2 hours, or when you press Esc. You can also click a detail in the panel to copy it. Gender and ID type are dropdowns on TTD's form, so pick those there. ID numbers show only the last 4 digits, but the full number is copied.
- **Alerts:** every 30 minutes the extension reads TTD's public "Latest updates" feed. New or changed announcements that match your topics show a desktop notification. On macOS, allow notifications for Chrome in System Settings → Notifications.

## If a field isn't filled

Click the extension icon, then **Copy debug info**, and open an issue with what it copies. It lists how each field on the page is built and what the extension took it for; anything typed in the fields is left out.

You can also map a field yourself under **Custom selectors** in settings, e.g.

```json
{ "pilgrim.idNumber": "input[name='idProofNo']" }
```

## Development

```bash
npm install
npm test        # runs every check against local mock pages in headless Chromium
npm run build   # makes dist/<name>-<version>.zip for the Chrome Web Store
```

| File | What it does |
| --- | --- |
| `content.js` | Finds and fills form fields on TTD pages |
| `copy.html`, `copy.js` | The copy panel |
| `checks.js` | Checks saved details for slips |
| `announcements.js`, `background.js` | Announcement checks, reminders, keyboard shortcut |
| `popup.*`, `options.*` | Toolbar popup and settings page |
| `test/` | Mock TTD pages and the test runner |

## License

[MIT](LICENSE)
