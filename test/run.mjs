// Runs every check against local mock pages in headless Chromium. Usage: npm test
import { chromium } from "playwright";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const page = (name) => "file://" + path.join(ROOT, "test", name);
let failures = 0;
const check = (name, ok, detail = "") => {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${!ok && detail ? "  " + detail : ""}`);
};
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("table tr")].slice(1)
  .map((tr) => [...tr.querySelectorAll("input,select")].map((e) => (e.tagName === "SELECT" ? e.options[e.selectedIndex].text : e.value))));
const FILLED = JSON.stringify([
  ["Test Pilgrim One", "33", "Male", "AADHAR CARD", "123412341234"],
  ["Test Pilgrim Two", "30", "Female", "PASSPORT", "P1234567"]
]);

const browser = await chromium.launch();
const fresh = async (url, wait = 0) => {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  if (url) await p.goto(url);
  if (wait) await p.waitForTimeout(wait);
  return Object.assign(p, { errors });
};

// 1. Multi-step booking page: the extension never clicks; it fills once you move on yourself.
{
  const p = await fresh(page("mock.html"), 4000);
  check("never clicks a date, slot or Continue", (await p.evaluate(() => log.length)) === 0, JSON.stringify(await p.evaluate(() => log)));
  await p.click(".day[aria-label='20 December 2026']");
  await p.click("#s10");
  await p.click("#cont1");
  await p.waitForTimeout(6000);
  const r = await p.evaluate(() => ({
    clicks: log,
    pilgrims: [0, 1].map((i) => ["n", "a", "g", "t", "i"].map((k) => document.getElementById(k + i).value)),
    contact: ["em", "mob", "ct"].map((id) => document.getElementById(id).value),
    captcha: document.getElementById("cap").value,
    captchaFocused: document.activeElement.id === "cap"
  }));
  check("fills the next step after you continue", JSON.stringify(r.pilgrims) === JSON.stringify([
    ["Test Pilgrim One", "33", "M", "AADHAAR CARD", "123412341234"], ["Test Pilgrim Two", "30", "F", "PASSPORT", "P1234567"]]), JSON.stringify(r.pilgrims));
  check("fills contact details", r.contact.join() === "test@example.com,9999999999,Bengaluru", r.contact.join());
  check("leaves the CAPTCHA empty and focuses it", !r.captcha && r.captchaFocused);
  check("no extra clicks after your own", r.clicks.length === 3, JSON.stringify(r.clicks));
  check("no page errors (booking page)", !p.errors.length, p.errors.join("; "));
  await p.close();
}

// 2. Table forms like the Srivani page, in several shapes.
for (const [file, label] of [
  ["srivani-mock.html", "labels only in the table header"],
  ["srivani-split-mock.html", "header in a separate table, extension loaded twice"],
  ["srivani-late-mock.html", "ID type options load late"],
  ["srivani-widget-mock.html", "ID type hidden behind a styled dropdown"]
]) {
  const p = await fresh(page(file), 7000);
  check(`table form: ${label}`, JSON.stringify(await rows(p)) === FILLED, JSON.stringify(await rows(p)));
  check(`table form: Continue never clicked (${label})`, (await p.evaluate(() => window.clicked || 0)) === 0);
  await p.close();
}

// 3. Debug snapshot answers and describes the dropdown.
{
  const p = await fresh(page("srivani-widget-mock.html"), 7000);
  const info = await p.evaluate(() => new Promise((res) =>
    (window.__ttdListeners || []).forEach((f) => f({ type: "ttd-debug" }, {}, res))));
  const idType = info.fields?.find((f) => f.attrs["ng-model"] === "p.t0");
  check("debug snapshot lists fields", info.fields?.length > 5 && idType?.kind === "pilgrim.idType" && idType.widget === true);
  await p.close();
}

// 4. A field that keeps rejecting its value gets at most 2 tries (no loop).
{
  const p = await fresh(page("loop-mock.html"), 8000);
  const tries = await p.evaluate(() => rejTries());
  check("rejecting field is tried at most twice", tries <= 2, `tries=${tries}`);
  await p.close();
}

// 5. You always win over the extension.
{
  let p = await fresh(page("srivani-late-mock.html"), 1700);
  await p.locator('select[ng-model="p.t0"]').selectOption({ label: "PASSPORT" });
  await p.waitForTimeout(7000);
  const r = await rows(p);
  check("keeps a dropdown you picked yourself", r[0][3] === "PASSPORT", JSON.stringify(r[0]));
  check("still fills the fields you didn't touch", r[1][3] === "PASSPORT" && !!r[1][4], JSON.stringify(r[1]));
  await p.close();

  p = await fresh(page("srivani-late-mock.html"));
  const box = p.locator('input[placeholder="Enter ID Card Number"]').first();
  await box.click();
  let stolen = 0;
  for (let i = 0; i < 8; i++) {
    await p.keyboard.type("9");
    await p.waitForTimeout(400);
    if (!(await box.evaluate((e) => document.activeElement === e))) stolen++;
  }
  check("never moves the cursor while you type", stolen === 0, `stolen=${stolen}`);
  check("keeps what you typed", (await box.inputValue()) === "99999999");
  await p.close();

  p = await fresh(page("srivani-mock.html"));
  await p.keyboard.press("Escape");
  await p.waitForTimeout(5000);
  check("Esc pauses filling", (await rows(p)).flat().every((v) => !v || v === "Select"));
  await p.close();
}

// 6. The main booking site rejects script input, so nothing is sent there.
{
  const ctx = await browser.newContext();
  await ctx.route("https://ttdevasthanams.ap.gov.in/**", (r) => {
    const file = path.join(ROOT, new URL(r.request().url()).pathname);
    return fs.existsSync(file)
      ? r.fulfill({ body: fs.readFileSync(file), contentType: file.endsWith(".js") ? "text/javascript" : "text/html" })
      : r.abort();
  });
  const p = await ctx.newPage();
  await p.goto("https://ttdevasthanams.ap.gov.in/test/srivani-mock.html");
  await p.waitForTimeout(2500);
  const toast = await p.evaluate(() => document.getElementById("ttd-autofill-toast")?.textContent || "");
  await p.waitForTimeout(3500);
  const r = await p.evaluate(() => ({
    values: [...document.querySelectorAll("table input, table select")].map((e) => (e.tagName === "SELECT" ? e.selectedIndex : e.value)),
    marks: document.querySelectorAll("[data-ttd-filled]").length
  }));
  check("main TTD site: sends nothing", r.values.every((v) => !v) && r.marks === 0, JSON.stringify(r));
  check("main TTD site: points you to the copy panel", toast.includes("copy panel"), toast);
  await ctx.close();
}
await browser.close();

// 7. Copy panel, popup and options, with the real extension loaded.
{
  // Test copy of the extension that may also read the clipboard, to check what was copied.
  const ext = fs.mkdtempSync(path.join(os.tmpdir(), "ttd-ext-"));
  for (const f of fs.readdirSync(ROOT)) if (/\.(js|html|png|json)$/.test(f) && f !== "package.json" && f !== "package-lock.json") fs.copyFileSync(path.join(ROOT, f), path.join(ext, f));
  const manifest = JSON.parse(fs.readFileSync(path.join(ext, "manifest.json")));
  manifest.permissions.push("clipboardRead");
  fs.writeFileSync(path.join(ext, "manifest.json"), JSON.stringify(manifest));

  const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "ttd-profile-")), {
    channel: "chromium", headless: true, viewport: { width: 360, height: 760 },
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`]
  });
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent("serviceworker", { timeout: 15000 }));
  const id = new URL(sw.url()).host;
  const errors = [];
  const open = async (file) => {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(`${file}: ${e.message}`));
    await p.goto(`chrome-extension://${id}/${file}`);
    return p;
  };

  const panel = await open("copy.html");
  await panel.evaluate(() => chrome.storage.local.set({ settings: { ...TTD_DEFAULTS, activeGroupId: "a",
    groups: [
      { id: "a", name: "Family", pilgrims: [
        { name: "Test Pilgrim One", age: "33", gender: "Male", idType: "Aadhaar", idNumber: "111122223333" },
        { name: "Test Pilgrim Two", age: "62", gender: "Female", idType: "Passport", idNumber: "P1234567" }] },
      { id: "b", name: "Parents", pilgrims: [{ name: "Other Person", age: "70", gender: "Male", idType: "Aadhaar", idNumber: "999988887777" }] }],
    contact: { ...TTD_DEFAULTS.contact, email: "test@example.com", state: "Karnataka", city: "Bengaluru", pincode: "560001" } } }));
  await panel.waitForSelector("button[aria-label='Copy Name']");
  const clip = () => panel.evaluate(() => navigator.clipboard.readText());
  await panel.click("button[aria-label='Copy Email address']");
  check("copy panel: copies email", (await clip()) === "test@example.com");
  await panel.locator("button[aria-label='Copy Photo ID number']").first().click();
  check("copy panel: copies the full ID number", (await clip()) === "111122223333");
  const text = await panel.locator("#details").innerText();
  check("copy panel: shows only the last 4 digits", !text.includes("111122223333") && text.includes("3333"));
  check("copy panel: dropdown values are not copy buttons", (await panel.getByText("Pick on TTD").count()) === 4);
  check("copy panel: no sideways scroll at 360px", await panel.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await panel.selectOption("#group", "b");
  await panel.waitForTimeout(300);
  check("copy panel: switching group works", (await panel.locator("#details").innerText()).includes("Other Person"));

  const popup = await open("popup.html");
  check("popup: no auto-click or date options", (await popup.locator("#autoContinue, #pickDateSlot").count()) === 0);
  const closed = popup.waitForEvent("close", { timeout: 5000 }).then(() => true).catch(() => false);
  await popup.click("#copyPanel");
  check("popup: opens the copy panel", await closed);

  const options = await open("options.html");
  await options.waitForTimeout(500);
  await options.click("#save");
  await options.waitForTimeout(300);
  check("options: saves", (await options.locator("#status").innerText()).includes("Saved"));
  check("options: no preferred dates section", !(await options.locator("body").innerText()).includes("Preferred dates"));
  check("no errors in extension pages", !errors.length, errors.join("; "));
  await ctx.close();
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
