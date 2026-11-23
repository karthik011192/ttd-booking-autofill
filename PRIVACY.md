# Privacy policy

*Pilgrim Autofill for TTD (Unofficial). Last updated 23 November 2026.*

## What the extension stores

The details you type into its settings: pilgrim names, ages, dates of birth, gender, ID proof type and number, and contact details (email, mobile, address, city, state, pincode, country, PAN, gothram). It also keeps the TTD announcements it has already seen, so it can tell you about new ones.

All of this is saved with Chrome's `storage.local`, on your own computer. It is not synced, and it is never sent to the developer or to any other server.

## Where your details go

Only into the TTD form you have open, when the extension fills it, or onto your clipboard when you click a detail in the copy panel. Nowhere else.

## Network requests

The extension makes one kind of request: it reads TTD's public announcements feed at `https://ttdevasthanams.ap.gov.in/cms/api/universal-latest-updates`, without cookies or any of your details. It has no analytics, tracking, ads or remote code.

## Permissions and why

| Permission | Why |
| --- | --- |
| Access to `ttdevasthanams.ap.gov.in` and `tirupatibalaji.ap.gov.in` | Fill forms on TTD's online services portal, show a notice on the main booking site, and read the announcements feed. No other site |
| `storage` | Save your details and settings on your computer |
| `scripting` | Load the latest version of the form filler into an open TTD page when you click Fill now |
| `alarms`, `notifications` | Check announcements on a schedule and show alerts and reminders |
| `sidePanel` | Show the copy panel beside the TTD page |
| `clipboardWrite` | Copy a detail when you click it in the copy panel |

## Removing your data

Delete the groups and details in settings, or remove the extension. Chrome deletes everything it stored.

## Contact

Open an issue at https://github.com/karthik011192/ttd-booking-autofill/issues
