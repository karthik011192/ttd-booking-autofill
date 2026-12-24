// Renders Chrome Web Store images into store/: three 1280x800 screenshots and a 440x280 promo tile.
// Uses made-up sample details. Usage: node scripts/store-assets.mjs
import { chromium } from "playwright";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "store");
fs.mkdirSync(out, { recursive: true });

const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "ttd-assets-")), {
  channel: "chromium", headless: true, deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`]
});
const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker"));
const id = new URL(sw.url()).host;
const url = (f) => `chrome-extension://${id}/${f}`;

const p = await ctx.newPage();
await p.goto(url("copy.html"));
// Sample release times a week from now, at 10:00 AM and 3:00 PM IST, written the way TTD writes them.
const day = new Date(Date.now() + 7 * 86400000);
const ist = (h) => Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h, 0) - 330 * 60000;
const ddmmyyyy = [day.getUTCDate(), day.getUTCMonth() + 1].map((n) => String(n).padStart(2, "0")).join(".") + "." + day.getUTCFullYear();
const future = { sed: ist(10), acc: ist(15), date: ddmmyyyy };
await p.evaluate((future) => chrome.storage.local.set({
  settings: { ...TTD_DEFAULTS, activeGroupId: "fam",
    groups: [
      { id: "fam", name: "Family", pilgrims: [
        { name: "Ananya Rao", age: "34", dob: "", gender: "Female", idType: "Aadhaar", idNumber: "999941057058" },
        { name: "Vikram Rao", age: "37", dob: "", gender: "Male", idType: "Passport", idNumber: "Z4821937" }] },
      { id: "par", name: "Parents", pilgrims: [{ name: "Lakshmi Rao", age: "64", dob: "", gender: "Female", idType: "Aadhaar", idNumber: "999971658847" }] }],
    contact: { ...TTD_DEFAULTS.contact, email: "ananya.rao@example.com", mobile: "9876543210", state: "Karnataka", city: "Bengaluru", pincode: "560034", country: "India" } },
  announce: { seen: {}, unread: ["a1", "a2"], lastChecked: Date.now() - 4 * 60000, error: null, items: [
    { id: "a1", title: "Special Entry Darshan", text: "Special Entry Darshan (Rs.300) tickets for February-2027 will be available for booking from " + future.date + " at 10:00 AM.", link: "#", opensAt: future.sed },
    { id: "a2", title: "Accommodation", text: "Tirumala and Tirupati Accommodation Quota for February-2027 will be available for booking w.e.f. " + future.date + ", 03:00 PM.", link: "#", opensAt: future.acc },
    { id: "a3", title: "Angapradakshinam", text: "Tirumala Angapradakshinam tokens for January-2027 have been completed.", link: "#", opensAt: null }] }
}), future);

const shoot = async (file, size, prep) => {
  const pg = await ctx.newPage();
  await pg.setViewportSize(size);
  await pg.goto(url(file));
  await pg.waitForTimeout(600);
  if (prep) await prep(pg);
  const buf = await pg.screenshot();
  await pg.close();
  return "data:image/png;base64," + buf.toString("base64");
};

const panel = await shoot("copy.html", { width: 380, height: 700 }, async (pg) => {
  await pg.click("button[aria-label='Copy Email address']");
  await pg.locator("button[aria-label='Copy Name']").first().click();
  await pg.check("#guided");
  await pg.waitForTimeout(200);
});
const popup = await shoot("popup.html", { width: 368, height: 640 });
const options = await shoot("options.html", { width: 1000, height: 700 }, (pg) => pg.evaluate(() => scrollTo(0, 230)));
const alertsOpts = await shoot("options.html", { width: 1000, height: 560 }, (pg) => pg.evaluate(() => [...document.querySelectorAll("h2")].find((h) => /Announcement/.test(h.textContent)).scrollIntoView({ block: "start" })));

// Each screenshot: a short headline beside the real UI, on a warm background.
const frame = (title, sub, img, w) => `<!doctype html><html><head><style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1280px; height: 800px; overflow: hidden; background: linear-gradient(135deg, #fbf3ea, #f3e2d0);
         font-family: -apple-system, system-ui, sans-serif; color: #2b1d12; display: flex; align-items: center; gap: 56px; padding: 0 72px; }
  .copy { flex: 1; }
  .tag { display: inline-block; font-size: 15px; font-weight: 600; color: #a34a08; letter-spacing: .02em; margin-bottom: 18px; }
  h1 { font-size: 46px; line-height: 1.12; font-weight: 700; margin-bottom: 20px; letter-spacing: -.01em; }
  p { font-size: 21px; line-height: 1.45; color: #5d4634; max-width: 470px; }
  .shot { flex: none; width: ${w}px; border-radius: 14px; overflow: hidden; box-shadow: 0 24px 60px rgba(84, 46, 14, .22), 0 0 0 1px rgba(84, 46, 14, .08); background: #fff; }
  .shot img { display: block; width: 100%; }
  .foot { position: absolute; left: 72px; bottom: 34px; font-size: 14px; color: #8a6d55; }
</style></head><body>
  <div class="copy"><div class="tag">Pilgrim Autofill for TTD · Unofficial</div><h1>${title}</h1><p>${sub}</p></div>
  <div class="shot"><img src="${img}"></div>
  <div class="foot">Not affiliated with TTD. Your details stay in your browser.</div>
</body></html>`;

const render = async (name, html, size = { width: 1280, height: 800 }) => {
  const pg = await ctx.newPage();
  await pg.setViewportSize(size);
  await pg.setContent(html);
  await pg.waitForTimeout(300);
  const file = path.join(out, name);
  await pg.screenshot({ path: file, scale: "css" });
  await pg.close();
  console.log("wrote", path.relative(root, file));
};

await render("screenshot-1-copy-panel.png", frame("Click a box, then paste",
  "Turn on guided paste and click a box on TTD's booking form. The right detail is copied for you, ready to paste. ID numbers show only the last 4 digits.", panel, 380));
await render("screenshot-2-alerts.png", frame("Know when booking opens",
  "Get a desktop alert when TTD posts a new announcement, and a reminder shortly before a quota is released.", popup, 368));
await render("screenshot-3-pilgrims.png", frame("Save each group once",
  "Keep pilgrim groups like Family and Parents. On TTD's online services portal, empty fields fill in for you. You still type the CAPTCHA and press every button.", options, 640));

await render("screenshot-4-alert-settings.png", frame("Follow only what you book",
  "Pick the topics you care about, like special entry darshan, accommodation or Srivani, how often to check, and how early to be reminded.", alertsOpts, 640));
const controlList = `<ul style="font-size:21px;line-height:1.75;color:#5d4634;padding-left:24px">
  <li>Never clicks Continue, Submit, Book, Pay or Get OTP</li><li>Never reads or fills CAPTCHA, OTP, card or UPI fields</li>
  <li>Fills only when you click Fill now</li><li>Your details stay on your computer</li></ul>`;
await render("screenshot-5-control.png", frame("You stay in control", "", popup, 368).replace("<p></p>", controlList));

const icon = "data:image/png;base64," + fs.readFileSync(path.join(root, "icon128.png")).toString("base64");
await render("promo-small-440x280.png", `<!doctype html><html><head><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: 440px; height: 280px; background: linear-gradient(135deg, #fbf3ea, #f0dcc6); font-family: -apple-system, system-ui, sans-serif;
         color: #2b1d12; display: flex; flex-direction: column; justify-content: center; padding: 0 36px; }
  img { width: 64px; height: 64px; margin-bottom: 18px; }
  h1 { font-size: 28px; line-height: 1.15; margin-bottom: 8px; }
  p { font-size: 15px; color: #5d4634; }
</style></head><body><img src="${icon}"><h1>Pilgrim Autofill for TTD</h1><p>Guided paste, saved details, booking alerts.</p></body></html>`, { width: 440, height: 280 });

await ctx.close();
