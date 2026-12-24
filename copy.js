// Side panel: shows saved details so you can copy each one and paste it into TTD yourself.
// The panel itself never reads or changes the TTD page. Guided paste (content.js) readies the clipboard
// for the box you click there, and tells this panel which details you have pasted.
const $ = (id) => document.getElementById(id);
const CONTACT_ROWS = [
  ["email", "Email address"], ["mobile", "Mobile"], ["country", "Country"], ["state", "State"],
  ["district", "District"], ["city", "City"], ["pincode", "Pincode"], ["address", "Address"], ["gothram", "Gothram"]
];

let settings;
let copied = new Map(); // row key -> "Copied" or "Pasted"

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function maskId(value) {
  return value.length > 4 ? "•••• " + value.slice(-4) : value;
}

async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const box = el("textarea", { value: text });
    document.body.append(box);
    box.select();
    const ok = document.execCommand("copy");
    box.remove();
    if (!ok) throw new Error("copy failed");
  }
}

function textBlock(label, shown) {
  return el("span", { className: "text" }, [
    el("span", { className: "label", textContent: label }),
    el("span", { className: "value", textContent: shown })
  ]);
}

function copyRow(key, label, value, shown = value) {
  const isDone = copied.has(key);
  const action = el("span", { className: "action", textContent: copied.get(key) || "Copy" });
  const row = el("button", {
    type: "button",
    className: "row" + (isDone ? " done" : ""),
    ariaLabel: `Copy ${label}`
  }, [textBlock(label, shown), action]);

  row.onclick = async () => {
    try {
      await writeClipboard(value);
      copied.set(key, "Copied");
      row.classList.add("done");
      action.textContent = "Copied";
      $("status").textContent = `${label} copied. Paste it with ${TTD_PASTE_KEY}.`;
    } catch {
      $("status").textContent = `Couldn't copy ${label}. Please try again.`;
    }
  };
  return row;
}

// Gender and ID type are dropdowns on TTD's form, so there is nothing to paste.
function pickRow(label, value) {
  return el("div", { className: "row" }, [
    textBlock(label, value),
    el("span", { className: "action manual", textContent: "Pick on TTD" })
  ]);
}

function activeGroup() {
  return settings.groups.find((g) => g.id === settings.activeGroupId) || settings.groups[0];
}

function render() {
  const select = $("group");
  select.replaceChildren(...settings.groups.map((g) =>
    el("option", { value: g.id, textContent: g.name, selected: g.id === activeGroup()?.id })
  ));

  const sections = [];
  const contactRows = CONTACT_ROWS
    .filter(([key]) => settings.contact[key])
    .map(([key, label]) => copyRow("contact." + key, label, settings.contact[key]));
  if (contactRows.length) {
    sections.push(el("h2", { textContent: "General details" }), el("div", { className: "card" }, contactRows));
  }

  const pilgrims = (activeGroup()?.pilgrims || []).filter((p) => p.name);
  renderProblems(pilgrims.length ? ttdCheckDetails(pilgrims, settings.contact) : []);
  pilgrims.forEach((p, i) => {
    const id = `${activeGroup().id}.${i}.`;
    const rows = [copyRow(id + "name", "Name", p.name)];
    if (p.age) rows.push(copyRow(id + "age", "Age", String(p.age)));
    if (p.gender) rows.push(pickRow("Gender", p.gender));
    if (p.idType) rows.push(pickRow("Photo ID proof", p.idType));
    if (p.idNumber) rows.push(copyRow(id + "idNumber", "Photo ID number", p.idNumber, maskId(p.idNumber)));
    sections.push(el("h2", { textContent: `Pilgrim ${i + 1}` }), el("div", { className: "card" }, rows));
  });

  if (!sections.length) {
    const open = el("button", { type: "button", className: "link", textContent: "Add your details in settings" });
    open.onclick = () => chrome.runtime.openOptionsPage();
    sections.push(el("div", { className: "card" }, [el("div", { className: "empty" }, [open])]));
  }
  $("details").replaceChildren(...sections);
}

function renderProblems(problems) {
  const fix = el("button", { type: "button", className: "link", textContent: "Fix in settings" });
  fix.onclick = () => chrome.runtime.openOptionsPage();
  $("problems").hidden = !problems.length;
  $("problems").replaceChildren(
    el("b", { textContent: "Check before you book" }),
    el("ul", {}, problems.map((p) => el("li", { textContent: p }))),
    fix
  );
}

$("hint").textContent = `Click a detail to copy it, then paste it into the TTD form with ${TTD_PASTE_KEY}.`;
$("guidedHint").textContent = `Click a box on TTD and its detail is copied for you. Then press ${TTD_PASTE_KEY}. Turns off after 2 hours, or with Esc.`;
$("guided").onchange = (e) => chrome.storage.local.set({ guidedAt: e.target.checked ? Date.now() : 0 });

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type !== "ttd-guided-pasted") return;
  copied.set(msg.key, "Pasted");
  render();
});

$("group").onchange = (e) => {
  settings.activeGroupId = e.target.value;
  copied = new Map();
  $("status").textContent = "Nothing copied yet";
  ttdSaveSettings(settings);
  render();
};

chrome.storage.onChanged.addListener(async (changes) => {
  if (changes.guidedAt) $("guided").checked = ttdGuidedOn(changes.guidedAt.newValue);
  if (!changes.settings) return;
  settings = await ttdLoadSettings();
  render();
});

chrome.storage.local.get("guidedAt", (res) => { $("guided").checked = ttdGuidedOn(res.guidedAt); });
ttdLoadSettings().then((s) => { settings = s; render(); });
