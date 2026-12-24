# Chrome Web Store listing

Copy each block into the matching field in the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole).

## Package

Upload `dist/ttd-booking-autofill-1.7.0.zip` (make it with `npm run build`).

## Store listing tab

**Name** (from the manifest): Pilgrim Autofill for TTD (Unofficial)

**Summary** (from the manifest): Unofficial helper for TTD bookings: guided paste for your saved pilgrim details, form filling, and booking alerts.

**Description:**

```
Save your pilgrim details once and stop retyping them for every TTD darshan, accommodation and seva booking at Tirumala and Tirupati.

Pilgrim Autofill for TTD is an unofficial helper for people who book with Tirumala Tirupati Devasthanams online. It is not affiliated with, endorsed by, or connected to TTD.

WHAT IT DOES
• When you click Fill now, fills saved pilgrim details (name, age, gender, ID proof, contact) on TTD's online services portal, such as the Srivani Break Darshan pilgrim details page.
• Guided paste for the main booking site: click a box and the right detail is copied for you, ready to paste. TTD's main booking site only accepts input from a person, so the extension does not fill it. You make every click and paste.
• Checks your saved details for slips, such as a mistyped Aadhaar number, before booking day.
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

—

తెలుగు
ప్రతి TTD బుకింగ్‌కు యాత్రికుల వివరాలను మళ్లీ మళ్లీ టైప్ చేయాల్సిన అవసరం లేదు. పేర్లు, వయస్సు, లింగం, ID వివరాలను ఒకసారి సేవ్ చేయండి.
• ఆన్‌లైన్ సేవల పోర్టల్‌లో "Fill now" నొక్కినప్పుడు ఖాళీ ఫీల్డ్‌లను నింపుతుంది.
• ప్రధాన బుకింగ్ సైట్ కోసం గైడెడ్ పేస్ట్: ఫారమ్‌లో ఒక బాక్స్‌పై క్లిక్ చేస్తే సరైన వివరం కాపీ అవుతుంది; మీరు పేస్ట్ చేయండి.
• కొత్త TTD ప్రకటనలు వచ్చినప్పుడు అలర్ట్, బుకింగ్ తెరిచే ముందు రిమైండర్.
• ఏ బటన్‌నూ నొక్కదు; CAPTCHA, OTP, పేమెంట్ ఫీల్డ్‌లను తాకదు.
• మీ వివరాలు మీ కంప్యూటర్‌లోనే ఉంటాయి.
ఇది తిరుమల తిరుపతి దేవస్థానములు (TTD)తో సంబంధం లేని అనధికారిక సాధనం.

—

தமிழ்
ஒவ்வொரு TTD முன்பதிவுக்கும் யாத்ரீகர் விவரங்களை மீண்டும் மீண்டும் தட்டச்சு செய்ய வேண்டாம். பெயர், வயது, பாலினம், அடையாள அட்டை விவரங்களை ஒருமுறை சேமியுங்கள்.
• ஆன்லைன் சேவைகள் போர்ட்டலில் "Fill now" அழுத்தும்போது காலியான புலங்களை நிரப்புகிறது.
• முக்கிய முன்பதிவு தளத்திற்கு வழிகாட்டும் ஒட்டுதல்: படிவத்தில் ஒரு பெட்டியைக் கிளிக் செய்தால் சரியான விவரம் நகலெடுக்கப்படும்; நீங்கள் ஒட்டவும்.
• புதிய TTD அறிவிப்புகள் வந்தவுடன் அறிவிப்பு, முன்பதிவு திறக்கும் முன் நினைவூட்டல்.
• எந்தப் பொத்தானையும் அழுத்தாது; CAPTCHA, OTP, பணம் செலுத்தும் புலங்களைத் தொடாது.
• உங்கள் விவரங்கள் உங்கள் கணினியிலேயே இருக்கும்.
இது திருமலை திருப்பதி தேவஸ்தானத்துடன் (TTD) தொடர்பில்லாத அதிகாரப்பூர்வமற்ற கருவி.
```

**Category:** Productivity → Tools (or "Workflow & Planning")

**Language:** English (India)

**Images** (all in this folder):

| Field | File |
| --- | --- |
| Store icon (128×128) | `../icon128.png` |
| Screenshots (1280×800) | `screenshot-1-copy-panel.png`, `screenshot-2-alerts.png`, `screenshot-3-pilgrims.png`, `screenshot-4-alert-settings.png`, `screenshot-5-control.png` |
| Small promo tile (440×280) | `promo-small-440x280.png` |

**Homepage URL:** https://github.com/karthik011192/ttd-booking-autofill

**Support URL:** https://github.com/karthik011192/ttd-booking-autofill/issues

## Privacy practices tab

**Single purpose:**

```
Helps a user enter their own saved pilgrim and contact details into TTD (Tirumala Tirupati Devasthanams) booking forms, and alerts them to new TTD announcements.
```

**Permission justifications:**

| Permission | Justification |
| --- | --- |
| storage | Saves the pilgrim and contact details the user enters, and their settings, on their own computer. |
| scripting | When the user clicks Fill now on a TTD page, loads the form filler into that page. It only runs on TTD's two domains. |
| alarms | Checks TTD's public announcements feed on a schedule (every 30 minutes by default) and schedules reminders before booking windows open. |
| notifications | Shows a desktop alert for new TTD announcements and booking reminders. |
| sidePanel | Shows the copy panel beside the TTD page so the user can copy their details while filling the form by hand. |
| clipboardWrite | Copies a detail to the clipboard when the user clicks it in the copy panel, or clicks its box on the TTD form while guided paste is on. The clipboard is never read. |
| Host permissions (ttdevasthanams.ap.gov.in, tirupatibalaji.ap.gov.in) | Fills forms on TTD's online services portal, reads box labels on the main booking site to copy the matching detail for guided paste (it does not fill that site), and reads TTD's public announcements feed. No other sites. |

**Remote code:** No, I am not using remote code.

**Data usage:**
- Tick **Personally identifiable information** (names, ages, ID numbers, email, mobile, address). Leave everything else unticked, including Personal communications and Location.
- Then tick all three certifications: not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending.

The data is stored locally and never transmitted, but the dashboard asks what the extension *handles*, so declaring it is the safe answer.

**Privacy policy URL:** https://github.com/karthik011192/ttd-booking-autofill/blob/main/PRIVACY.md

## Distribution tab

**Visibility:** Public. **Regions:** all (or just India).

## Note for the reviewer (Test instructions field, optional)

```
TTD booking pages need a TTD account and OTP login, so they can't be reviewed directly. The repository's test/ folder has mock copies of the forms; run `npm install && npm test` to see every behaviour checked. On ttdevasthanams.ap.gov.in it only copies details for the user to paste (off until turned on in the side panel). The extension never clicks buttons or touches CAPTCHA, OTP or payment fields.
```

## Notes

- **Search keywords:** the Web Store has no keyword field. It ranks on the name, summary and description, so the description names what people search: TTD, Tirumala, Tirupati, darshan booking, Special Entry Darshan, Srivani, accommodation, seva. Don't add a keyword list: the Web Store treats that as spam.
- **Telugu and Tamil:** these sit in the English description because separate per-language listings need the extension itself to be translated (`_locales`). Have a native speaker read them before you submit.
