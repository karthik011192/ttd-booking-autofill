# Chrome Web Store listing

Copy each block into the matching field in the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## Package

Upload `dist/ttd-booking-autofill-1.6.0.zip` (make it with `npm run build`).

## Store listing tab

**Name** (from the manifest): Pilgrim Autofill for TTD (Unofficial)

**Summary** (from the manifest): Unofficial helper for TTD bookings: fills your saved pilgrim details, copy panel, and alerts for new TTD announcements.

**Description:**

```
Save your pilgrim details once and stop retyping them for every TTD booking.

Pilgrim Autofill for TTD is an unofficial helper for people who book with Tirumala Tirupati Devasthanams online. It is not affiliated with, endorsed by, or connected to TTD.

WHAT IT DOES
• Fills saved pilgrim details (name, age, gender, ID proof, contact) on TTD's online services portal, such as the Srivani Break Darshan pilgrim details page.
• Copy panel for the main booking site: click a detail to copy it, then paste it into the form. TTD's main booking site only accepts input typed by a person, so the extension does not fill it.
• Desktop alerts when TTD posts a new announcement, and a reminder shortly before a booking window opens.
• Several pilgrim groups (for example Family and Parents). Pick who you are booking for before you start.

WHAT IT NEVER DOES
• Click any button: Continue, Submit, Book, Pay or Get OTP. Every step is yours.
• Read or fill CAPTCHA, OTP, password, card or UPI fields.
• Change a field you have touched, or move your cursor.
• Send your details anywhere. Everything stays in your browser.

PRIVACY
Your details are saved only on your computer (Chrome local storage). The only network request the extension makes is to read TTD's public announcements feed. No analytics, no tracking, no ads.

Open source: https://github.com/karthik011192/ttd-booking-autofill
```

**Category:** Productivity → Tools (or "Workflow & Planning")

**Language:** English (India)

**Images** (all in this folder):

| Field | File |
| --- | --- |
| Store icon (128×128) | `../icon128.png` |
| Screenshots (1280×800) | `screenshot-1-copy-panel.png`, `screenshot-2-alerts.png`, `screenshot-3-pilgrims.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |

**Homepage URL:** https://github.com/karthik011192/ttd-booking-autofill

**Support URL:** https://github.com/karthik011192/ttd-booking-autofill/issues

## Privacy practices tab

**Single purpose:**

```
Helps a user fill their own saved pilgrim and contact details into TTD (Tirumala Tirupati Devasthanams) booking forms, and alerts them to new TTD announcements.
```

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| storage | Saves the pilgrim and contact details the user enters, and their settings, on their own computer. |
| scripting | When the user clicks Fill now on a TTD page, loads the form filler into that page. It only runs on TTD's two domains. |
| alarms | Checks TTD's public announcements feed on a schedule (every 30 minutes by default) and schedules reminders before booking windows open. |
| notifications | Shows a desktop alert for new TTD announcements and booking reminders. |
| sidePanel | Shows the copy panel beside the TTD page so the user can copy their details while filling the form by hand. |
| clipboardWrite | Copies a detail to the clipboard when the user clicks it in the copy panel. |
| Host permissions (ttdevasthanams.ap.gov.in, tirupatibalaji.ap.gov.in) | Fills forms on TTD's online services portal, shows a notice on the main booking site, and reads TTD's public announcements feed. No other sites. |

**Remote code:** No, I am not using remote code.

**Data usage:**
- Tick **Personally identifiable information** (names, ID numbers) and **Personal communications**: leave unticked. Tick **Location** only if asked about city/state/pincode (the extension stores them locally).
- Then tick all three certifications: not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending.

The data is stored locally and never transmitted, but the dashboard asks what the extension *handles*, so declaring it is the safe answer.

**Privacy policy URL:** https://github.com/karthik011192/ttd-booking-autofill/blob/main/PRIVACY.md

## Distribution tab

**Visibility:** Public. **Regions:** all (or just India).

## Note for the reviewer (Test instructions field, optional)

```
TTD booking pages need a TTD account and OTP login, so they can't be reviewed directly. The repository's test/ folder has mock copies of the forms; run `npm install && npm test` to see every behaviour checked. The extension only fills fields; it never clicks buttons or touches CAPTCHA, OTP or payment fields.
```
