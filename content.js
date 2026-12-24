// TTD Booking Autofill — content script.
// Fills empty fields from the saved profile. It never clicks buttons.
// It never touches CAPTCHA, OTP, password or payment fields.
// On the main booking site it fills nothing: guided paste only readies the clipboard and you paste.
(() => {
  // The newest copy on the page takes over; any older copy switches itself off.
  const INSTANCE = Date.now() + ":" + Math.random();
  let dead = false;
  let observer = null;
  const shutDown = () => { dead = true; if (observer) observer.disconnect(); };
  document.dispatchEvent(new CustomEvent("ttd-autofill-takeover", { detail: INSTANCE }));
  document.addEventListener("ttd-autofill-takeover", (e) => { if (e.detail !== INSTANCE) shutDown(); });
  // True once the extension was reloaded/removed and this copy is left behind.
  const orphaned = () => { try { return !chrome.runtime.id; } catch { return true; } };

  const MARK = "data-ttd-filled";
  const BLOCKED = /captcha|otp|one.?time|password|pwd|verification.?code|security.?code|cvv|(credit|debit|atm)\s*card|card.?(expiry|holder)|upi|search/i;

  // Field kinds: first matching rule wins. Order matters (e.g. "id number" before "name").
  const RULES = [
    { key: "pilgrim.idNumber", re: /(id|proof|aadh?aa?r|passport|voter|licen[cs]e).{0,12}(no\b|num|number)|\baadh?aa?r\b(?!.*type)|proof.?id.?no|idno|id_number|photo.?id.?number/i, not: /\bname\b/i },
    { key: "pilgrim.idType", re: /(id|proof).{0,6}(type|proof|kind)|photo.?id(?!.*(no|num))|identity.?proof|id.?card(?!.*(no|num))/i, not: /\bname\b/i },
    { key: "pilgrim.dob", re: /\bdob\b|date.?of.?birth|birth.?date/i },
    { key: "pilgrim.age", re: /(^|[^a-z])age([^a-z]|$)/i },
    { key: "pilgrim.gender", re: /gender|\bsex\b/i },
    { key: "contact.email", re: /e-?mail/i },
    { key: "contact.mobile", re: /mobile|phone|contact.?no|cell/i },
    { key: "contact.pincode", re: /pin.?code|postal|zip/i },
    { key: "contact.district", re: /district/i },
    { key: "contact.city", re: /city|town|village/i },
    { key: "contact.state", re: /\bstate\b/i },
    { key: "contact.country", re: /country|nationality/i },
    { key: "contact.address", re: /address|street|door/i },
    { key: "contact.pan", re: /\bpan\b/i },
    { key: "contact.gothram", re: /go[th]+ra/i },
    { key: "pilgrim.name", re: /name/i, not: /user.?name|login|father|husband|guardian|bank|account|card|donor.?name/i },
    { key: "contact.donorName", re: /donor.?name/i }
  ];

  const SYNONYMS = {
    male: ["male", "m", "man"],
    female: ["female", "f", "woman"],
    transgender: ["transgender", "t", "other", "others", "third gender"],
    aadhaar: ["aadhaar", "aadhar", "adhaar", "adhar", "aadar", "uid", "uidai", "aadhaar card"],
    passport: ["passport"],
    "voter id": ["voter", "voter id", "epic", "election"],
    pan: ["pan", "pan card"],
    "driving licence": ["driving", "driving licence", "driving license", "dl"],
    "ration card": ["ration"]
  };

  // Dry run: report what would be filled/clicked, change nothing. Set window.__ttdDryRun = true before loading.
  const DRY = !!window.__ttdDryRun;
  const dryLog = (window.__ttdDryLog = []);

  let settings = null;
  let busy = false;
  // Each field gets at most 2 tries. If the page rejects the value we stop, instead of retrying forever.
  // ttdevasthanams.ap.gov.in ignores input that doesn't come from a real person (its form code
  // checks event.isTrusted). That is TTD's decision, so the extension sends nothing to this site.
  const MANUAL_ONLY_SITE = /(^|\.)ttdevasthanams\.ap\.gov\.in$/.test(location.hostname);
  let manualNoticePath = "";
  function noticeManualOnly() {
    if (manualNoticePath === location.pathname) return;
    if (![...document.querySelectorAll("input, select, textarea")].some(visible)) return;
    manualNoticePath = location.pathname;
    toast(ttdGuidedOn(guidedAt)
      ? `Guided paste is on. Click a box, then press ${TTD_PASTE_KEY}.`
      : "TTD only accepts typed input here. Use Open copy panel in the extension.");
  }

  const PACE_MS = 200;            // pause after each field
  const attempts = new WeakMap();

  // ---------- hands-off rules: you always win ----------
  // 1. A field you clicked or typed in is never touched again.
  // 2. While you are working in the form (last 3 seconds), nothing is filled or clicked.
  // 3. The cursor is never moved away from where you put it.
  // 4. Esc pauses the extension on this page until you click Fill now.
  let userTouched = new WeakSet();
  let lastUserAt = 0;
  let paused = false;
  const userBusy = () => Date.now() - lastUserAt < 3000;
  const isField = (t) => t && t.matches && t.matches("input, select, textarea, option, [role=combobox], [role=option], [role=listbox]");
  for (const type of ["mousedown", "keydown", "input", "change", "touchstart"]) {
    document.addEventListener(type, (e) => {
      if (!e.isTrusted || dead) return;            // our own synthetic events are not trusted
      if (type === "keydown" && e.key === "Escape") {
        if (MANUAL_ONLY_SITE) {
          if (ttdGuidedOn(guidedAt)) {
            chrome.storage.local.set({ guidedAt: 0 });
            toast("Guided paste is off. Turn it on again in the copy panel.");
          }
          return;
        }
        paused = true;
        toast("Paused on this page. Click Fill now to resume.");
        return;
      }
      const t = e.target;
      if (!isField(t)) return;
      lastUserAt = Date.now();
      userTouched.add(t.tagName === "OPTION" ? t.closest("select") || t : t);
    }, true);
  }
  const MAX_ATTEMPTS = 2;

  // ---------- helpers ----------
  const norm = (s) => (s || "").toString().toLowerCase().replace(/\s+/g, " ").trim();
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  function visible(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0";
  }

  function disabled(el) {
    return el.disabled || el.getAttribute("aria-disabled") === "true" ||
      /\b(disabled|unavailable|not-available|sold|full|blocked|inactive)\b/i.test(el.className?.baseVal ?? el.className ?? "");
  }

  // Everything that describes a field: attributes, its label, nearby text.
  function describe(el) {
    const parts = [
      el.getAttribute("aria-label"), el.getAttribute("placeholder"), el.getAttribute("name"),
      el.id, el.getAttribute("formcontrolname"), el.getAttribute("ng-model"), el.getAttribute("title"),
      el.getAttribute("data-placeholder"), el.getAttribute("label") // TTD puts the label in a custom attribute
    ];
    if (el.id) {
      const lab = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (lab) parts.push(lab.textContent);
    }
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) labelledBy.split(/\s+/).forEach((id) => parts.push(document.getElementById(id)?.textContent));
    const wrap = el.closest("label, mat-form-field, .mat-form-field, .mat-mdc-form-field, .form-group, .ant-form-item, .field, .input-group");
    if (wrap) {
      const lab = wrap.querySelector("label, mat-label, .mat-form-field-label, .form-label, legend");
      parts.push(lab ? lab.textContent : wrap.textContent.slice(0, 80));
    }
    // Table forms (one row per pilgrim): the label is the column header, e.g. "ID Proof Type".
    const cell = el.closest("td");
    const table = cell?.closest("table");
    if (cell && table) {
      const row = cell.parentElement;
      const noFields = (tr) => !tr.querySelector("input, select, textarea");
      let headRow = table.querySelector("thead tr") ||
        [...table.querySelectorAll("tr")].find((tr) => tr !== row && (tr.querySelector("th") || noFields(tr)));
      if (!headRow) {
        const before = [...document.querySelectorAll("tr")].filter((tr) =>
          noFields(tr) && tr.children.length === row.children.length &&
          (tr.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING));
        headRow = before[before.length - 1];
      }
      // Use the column position, allowing for colspan in the header.
      let col = 0;
      for (const c of cell.parentElement.children) { if (c === cell) break; col += c.colSpan || 1; }
      let pos = 0;
      for (const h of headRow?.children || []) {
        if (col >= pos && col < pos + (h.colSpan || 1)) { parts.push(h.textContent.trim()); break; }
        pos += h.colSpan || 1;
      }
    }
    // Nearby text before or after the box ("Label: <input>" and floating labels placed after the input).
    // Walk up a few levels and take short sibling text at the first level that has any.
    let node = el;
    for (let level = 0; level < 3 && node && node !== document.body; level++, node = node.parentElement) {
      const near = [node.previousElementSibling, node.nextElementSibling]
        .filter((s) => s && !s.querySelector("input, select, textarea"))
        .map((s) => s.textContent.trim())
        .filter((t) => t && t.length < 60);
      if (near.length) { parts.push(...near); break; }
    }
    return parts.filter(Boolean).join(" | ");
  }

  function classifyByOptions(el) {
    if (el.tagName !== "SELECT") return null;
    const opts = [...el.options].map((o) => norm(o.text));
    if (opts.some((t) => /aadh?a?a?r|passport|voter|driving|ration|pan\s*card/.test(t))) return "pilgrim.idType";
    if (opts.some((t) => /^(male|female)$/.test(t))) return "pilgrim.gender";
    return null;
  }

  function classify(el) {
    const byOptions = classifyByOptions(el);
    if (byOptions) return byOptions;
    const d = describe(el);
    if (BLOCKED.test(d)) return null;
    for (const r of RULES) if (r.re.test(d) && !(r.not && r.not.test(d))) return r.key;
    return null;
  }

  function isEmpty(el) {
    if (el.tagName === "SELECT") {
      const o = el.options[el.selectedIndex];
      return !o || el.selectedIndex <= 0 || !o.value || /select|choose|--/i.test(o.text);
    }
    if (isCustomSelect(el)) {
      const t = norm(el.querySelector(".mat-select-value-text, .mat-mdc-select-value-text, .ng-value, .selected")?.textContent);
      return !t;
    }
    return !el.value;
  }

  function isCustomSelect(el) {
    return el.tagName === "MAT-SELECT" || el.getAttribute("role") === "combobox" && el.tagName !== "INPUT" ||
      el.classList.contains("ng-select") || el.getAttribute("aria-haspopup") === "listbox";
  }

  // Set value in a way Angular / React notice.
  function setNative(el, value) {
    const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype :
      el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
    // No focus(): moving the cursor would close a dropdown you have open.
    setter.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  function matches(text, wanted) {
    const t = norm(text);
    const w = norm(wanted);
    if (!t || !w) return false;
    if (t === w) return true;
    const syn = SYNONYMS[w] || [w];
    return syn.some((s) => t === s || (s.length > 2 && t.includes(s)));
  }

  function formatDate(iso, el) {
    if (!iso) return "";
    if (el.type === "date") return iso;
    const [y, m, d] = iso.split("-");
    const ph = norm(el.getAttribute("placeholder"));
    if (/yyyy-mm-dd/.test(ph)) return iso;
    if (/mm\/dd/.test(ph)) return `${m}/${d}/${y}`;
    if (/-/.test(ph)) return `${d}-${m}-${y}`;
    return `${d}/${m}/${y}`;
  }

  async function fillCustomSelect(el, wanted) {
    el.click();
    let opts = [];
    for (let i = 0; i < 10 && !opts.length; i++) {
      await sleep(80);
      opts = [...document.querySelectorAll("mat-option, [role=option], .ng-option, .dropdown-item, li.option")].filter(visible);
    }
    const hit = opts.find((o) => matches(o.textContent, wanted));
    if (hit) { hit.click(); return true; }
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    return false;
  }

  function fillRadioGroup(radios, wanted) {
    const hit = radios.find((r) => {
      const lab = (r.id && document.querySelector(`label[for="${CSS.escape(r.id)}"]`)?.textContent) ||
        r.closest("label, mat-radio-button")?.textContent || r.value;
      return matches(lab, wanted) || matches(r.value, wanted);
    });
    if (hit && !hit.checked) { hit.click(); return true; }
    return false;
  }

  async function fillOne(el, kind, value) {
    if (value === undefined || value === null || value === "") return false;
    if (userTouched.has(el) || paused || userBusy()) return false; // you started working mid-fill
    const tries = attempts.get(el) || 0;
    if (tries >= (isCustomSelect(el) ? 1 : MAX_ATTEMPTS)) return false;
    // A native dropdown whose options haven't loaded yet: nothing to pick, nothing changes on the
    // page, so don't use up a try. We'll pick once the options arrive.
    if (el.tagName === "SELECT" && !DRY && ![...el.options].some((o) => matches(o.text, value) || matches(o.value, value))) return false;
    attempts.set(el, tries + 1);
    if (kind === "pilgrim.dob") value = formatDate(value, el);
    if (DRY) {
      dryLog.push({ action: "fill", kind, value: String(value), field: describe(el).slice(0, 80) });
      el.setAttribute(MARK, kind);
      return true;
    }
    if (el.tagName === "SELECT") {
      const opt = [...el.options].find((o) => matches(o.text, value) || matches(o.value, value));
      if (!opt) return false;
      opt.selected = true;
      setNative(el, opt.value);
    } else if (isCustomSelect(el)) {
      if (!(await fillCustomSelect(el, value))) return false;
    } else {
      setNative(el, String(value));
    }
    el.setAttribute(MARK, kind);
    await sleep(PACE_MS); // steady pace: one field at a time, not a burst
    return true;
  }


  // A native <select> hidden behind a styled dropdown (select2, bootstrap-select, chosen, …).
  // Setting the hidden select and firing "change" updates the widget too.
  function hasWidget(el) {
    if (el.tagName !== "SELECT" || el.disabled) return false;
    const near = [el.nextElementSibling, el.previousElementSibling, el.parentElement];
    return near.some((n) => n && visible(n) &&
      /select2|bootstrap-select|chosen|selectize|dropdown|ui-select|selectpicker|custom-select/i.test(String(n.className))) ||
      (el.parentElement && visible(el.parentElement) && el.closest("td") !== null);
  }

  // Snapshot of every form field for troubleshooting (values blanked).
  function debugInfo() {
    const all = [...document.querySelectorAll("input, select, textarea, [role=combobox], [role=listbox]")]
      .filter((e) => !["hidden", "submit", "button", "image", "file"].includes(e.type));
    return {
      url: location.href.replace(/[?#].*/, ""),
      frame: window === window.top ? "top" : "iframe",
      settingsLoaded: !!settings,
      enabled: settings?.enabled,
      pilgrimsWithId: profile().pilgrims.map((p) => ({ idType: p.idType, hasIdNumber: !!p.idNumber })),
      fields: all.slice(0, 40).map((e) => {
        const a = {};
        for (const x of e.attributes) if (!["style", "value"].includes(x.name)) a[x.name] = x.value.slice(0, 50);
        return {
          tag: e.tagName, type: e.type, attrs: a, visible: visible(e), widget: hasWidget(e),
          disabled: !!e.disabled, readOnly: !!e.readOnly, empty: isEmpty(e),
          described: describe(e).slice(0, 120), kind: classify(e), tries: attempts.get(e) || 0,
          filled: e.getAttribute(MARK),
          options: e.tagName === "SELECT" ? [...e.options].slice(0, 12).map((o) => o.value + "=" + o.text.trim()) : undefined,
          nextSibling: e.nextElementSibling ? e.nextElementSibling.tagName + "." + String(e.nextElementSibling.className).slice(0, 40) : null
        };
      })
    };
  }

  // ---------- profile ----------
  function profile() {
    const g = settings.groups.find((x) => x.id === settings.activeGroupId) || settings.groups[0];
    return { pilgrims: (g?.pilgrims || []).filter((p) => p.name), contact: settings.contact };
  }

  function valueFor(kind, index) {
    const p = profile();
    const [scope, field] = kind.split(".");
    if (scope === "pilgrim") return p.pilgrims[index]?.[field];
    if (field === "donorName") return p.pilgrims[0]?.name;
    return p.contact[field];
  }

  function customSelectors() {
    try { return settings.customSelectors ? JSON.parse(settings.customSelectors) : {}; } catch { return {}; }
  }

  // ---------- main passes ----------
  async function fillFields() {
    let filled = 0;
    const custom = customSelectors();

    // 1. Custom selectors first.
    for (const [kind, sel] of Object.entries(custom)) {
      if (kind === "continue") continue;
      let els;
      try { els = [...document.querySelectorAll(sel)].filter(visible); } catch { continue; }
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        el.setAttribute("data-ttd-custom", "1");
        if (!isEmpty(el)) continue;
        if (await fillOne(el, kind, valueFor(kind, kind.startsWith("pilgrim") ? i : 0))) filled++;
      }
    }

    // 2. Heuristic pass over every visible field, in page order.
    const fields = [...document.querySelectorAll(
      "input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=checkbox]):not([type=file]):not([type=image]), select, textarea, mat-select, [role=combobox], .ng-select"
    )].filter((el) => (visible(el) || hasWidget(el)) && !el.hasAttribute("data-ttd-custom") && !el.readOnly);

    const counters = {};
    const radioGroups = {};
    for (const el of fields) {
      if (el.type === "radio") {
        (radioGroups[el.name || describe(el)] ||= []).push(el);
        continue;
      }
      const kind = classify(el);
      if (!kind) continue;
      const idx = counters[kind] = (counters[kind] ?? -1) + 1;
      if (!isEmpty(el)) continue;
      if (await fillOne(el, kind, valueFor(kind, kind.startsWith("pilgrim") ? idx : 0))) filled++;
    }

    // 3. Radio groups (gender, usually).
    let genderIdx = 0;
    for (const radios of Object.values(radioGroups)) {
      const d = describe(radios[0]) + " " + radios.map((r) => r.value).join(" ");
      if (!/gender|sex|male|female/i.test(d)) continue;
      if (radios.some((r) => r.checked)) { genderIdx++; continue; }
      const g = profile().pilgrims[genderIdx++]?.gender;
      if (g && fillRadioGroup(radios, g)) filled++;
    }
    return filled;
  }

  // ---------- guided paste (main booking site only) ----------
  // You click a box, the matching saved detail goes onto your clipboard, and you paste it.
  // This never writes to the page, sends it events, or reads your clipboard.
  const GUIDE_LABELS = {
    name: "Name", age: "Age", dob: "Date of birth", gender: "Gender", idType: "Photo ID proof", idNumber: "Photo ID number",
    email: "Email address", mobile: "Mobile", country: "Country", state: "State", district: "District", city: "City",
    pincode: "Pincode", address: "Address", gothram: "Gothram", pan: "PAN", donorName: "Donor name"
  };
  let guidedAt = 0;
  let offered = null; // the box whose detail is on the clipboard

  async function guide(el) {
    offered = null;
    const kind = classify(el);
    if (!kind || el.disabled) return;
    const [scope, field] = kind.split(".");
    const label = GUIDE_LABELS[field];
    // Which pilgrim: the position of this box among boxes of the same kind, in page order.
    const same = [...document.querySelectorAll("input, select, textarea")].filter((x) => visible(x) && classify(x) === kind);
    const index = scope === "pilgrim" ? same.indexOf(el) : 0;
    const who = scope === "pilgrim" ? `Pilgrim ${index + 1}: ` : "";
    if (scope === "pilgrim" && !profile().pilgrims[index]) { toast(`No pilgrim ${index + 1} saved in this group.`); return; }
    let value = valueFor(kind, index);
    if (!value) { toast(`${who}${label} isn't saved. Type it yourself.`); return; }
    if (field === "gender" || field === "idType") { toast(`${who}pick ${value}.`); return; }
    if (el.readOnly || el.value) return; // already has something in it: leave your clipboard alone
    if (field === "dob") value = formatDate(value, el);
    const mine = offered = { el, label: who + label, value: String(value), key: scope === "pilgrim" ? `${activeGroupId()}.${index}.${field}` : kind };
    try {
      await navigator.clipboard.writeText(mine.value);
      if (offered === mine) toast(`${mine.label} is ready. Press ${TTD_PASTE_KEY}.`);
    } catch {
      if (offered === mine) { offered = null; toast(`Couldn't copy ${label}. Use the copy panel.`); }
    }
  }

  const activeGroupId = () => (settings.groups.find((x) => x.id === settings.activeGroupId) || settings.groups[0])?.id;
  const guiding = () => MANUAL_ONLY_SITE && !dead && settings && ttdGuidedOn(guidedAt) && !orphaned();

  let movedAt = 0; // your last real click or key press anywhere on the page
  for (const type of ["mousedown", "touchstart", "keydown"]) {
    window.addEventListener(type, (e) => { if (e.isTrusted) movedAt = Date.now(); }, { capture: true, passive: true });
  }

  document.addEventListener("focusin", (e) => {
    // Only boxes you moved to yourself, by click or Tab, not ones the page focused.
    if (!guiding() || !e.isTrusted || Date.now() - movedAt > 1000) return;
    if (e.target.matches?.("input, select, textarea")) guide(e.target);
  }, true);

  document.addEventListener("paste", (e) => {
    const done = offered;
    if (!guiding() || !e.isTrusted || !done || e.target !== done.el) return;
    setTimeout(() => {
      if (dead || orphaned()) return;
      const ok = norm(done.el.value) === norm(done.value);
      toast(ok ? `${done.label} pasted. Click the next box.` : `Check ${done.label}: the form shows something different.`);
      // Tells the copy panel which detail is done. The value itself isn't sent.
      if (ok) chrome.runtime.sendMessage({ type: "ttd-guided-pasted", key: done.key }).catch(() => {});
    }, 250);
  }, true);

  function focusCaptcha() {
    const box = [...document.querySelectorAll("input")].find((i) => visible(i) && /captcha/i.test(describe(i)) && !i.value);
    // Only when you haven't put the cursor anywhere yourself.
    const free = !lastUserAt && (!document.activeElement || document.activeElement === document.body);
    if (box && free) { box.focus(); box.scrollIntoView({ block: "center" }); return true; }
    return false;
  }

  function toast(msg) {
    let t = document.getElementById("ttd-autofill-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "ttd-autofill-toast";
      t.style.cssText = "position:fixed;z-index:2147483647;right:16px;bottom:16px;background:#1d1d1f;color:#fff;font:13px -apple-system,system-ui,sans-serif;padding:9px 12px;border-radius:8px;box-shadow:0 4px 16px rgba(0,0,0,.25);transition:opacity .3s;pointer-events:none";
      document.documentElement.append(t);
    }
    t.textContent = "TTD Autofill · " + msg;
    t.style.opacity = "1";
    clearTimeout(t._h);
    t._h = setTimeout(() => (t.style.opacity = "0"), 3000);
  }

  async function run(force = false) {
    if (dead) return;
    if (orphaned()) { shutDown(); return; }
    if (MANUAL_ONLY_SITE) { noticeManualOnly(); return; }
    if (force) { paused = false; userTouched = new WeakSet(); lastUserAt = 0; }
    if (paused) return;
    if (userBusy()) { schedule(); return; }        // wait until you've been idle for 3 seconds
    if (busy || !settings || (!settings.enabled && !force)) return;
    busy = true;
    try {
      // Fills fields only. Every button (Continue, Submit, Pay) is always yours to press.
      const filled = await fillFields();
      const captcha = focusCaptcha();
      if (filled) toast(`Filled ${filled} field${filled === 1 ? "" : "s"}${captcha ? " — type the CAPTCHA" : ""}`);
      else if (force) toast(captcha ? "Nothing new to fill — type the CAPTCHA" : "Nothing new to fill on this page");
    } finally {
      busy = false;
      // The page changed while we worked (e.g. a new step loaded): look once more.
      // Fields already tried are capped, so this can't loop.
      if (changedWhileBusy) { changedWhileBusy = false; schedule(); }
    }
  }

  // Re-run whenever the page changes (single-page app steps), debounced.
  // Ignore changes we cause ourselves (toast, dropdown overlays opened while filling),
  // and never run more than once a second.
  let timer;
  let lastRun = 0;
  const schedule = () => {
    clearTimeout(timer);
    const wait = Math.max(400, 1000 - (Date.now() - lastRun));
    timer = setTimeout(() => { lastRun = Date.now(); run(); }, wait);
  };
  let changedWhileBusy = false;
  observer = new MutationObserver((records) => {
    if (dead) return;
    if (busy) { changedWhileBusy = true; return; }
    const toastEl = document.getElementById("ttd-autofill-toast");
    if (records.every((r) => toastEl && (r.target === toastEl || toastEl.contains(r.target)))) return;
    schedule();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
    if (dead) return;
    if (msg?.type === "ttd-fill-now") {
      // Reload settings first so a freshly injected copy can fill straight away.
      ttdLoadSettings().then((s) => { settings = s; run(true); });
      reply({ ok: true });
      return;
    }
    if (msg?.type === "ttd-debug" && window === window.top) {
      // Top frame always answers, and lists embedded frames so we can see if the form is inside one.
      if (!settings) { ttdLoadSettings().then((s) => { settings = s; answerDebug(reply); }); return true; }
      answerDebug(reply);
    }
  });

  function answerDebug(reply) {
      try {
        const frames = [...document.querySelectorAll("iframe, frame")].map((f) => {
          let sameOrigin = false, fieldCount = null, inner = null;
          try {
            const d = f.contentDocument;
            sameOrigin = !!d;
            if (d) {
              fieldCount = d.querySelectorAll("input, select, textarea").length;
              inner = [...d.querySelectorAll("select")].slice(0, 10).map((e) => ({
                attrs: Object.fromEntries([...e.attributes].filter((x) => x.name !== "style").map((x) => [x.name, x.value.slice(0, 40)])),
                options: [...e.options].slice(0, 10).map((o) => o.value + "=" + o.text.trim())
              }));
            }
          } catch {}
          return { src: (f.src || "(blank)").replace(/[?#].*/, ""), sameOrigin, fieldCount, visible: visible(f), selects: inner };
        });
        reply(Object.assign(debugInfo(), { frames }));
      } catch (e) { reply({ error: String(e && e.stack || e) }); }
  }

  chrome.storage.onChanged.addListener((changes) => {
    if (dead) return;
    if (changes.guidedAt) { guidedAt = changes.guidedAt.newValue || 0; offered = null; manualNoticePath = ""; schedule(); }
    if (changes.settings) { settings = changes.settings.newValue; offered = null; schedule(); }
  });

  chrome.storage.local.get("guidedAt", (res) => { guidedAt = res.guidedAt || 0; });
  ttdLoadSettings().then((s) => { settings = s; schedule(); });
})();
