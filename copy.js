// Side panel: shows saved details so you can copy each one and paste it into TTD yourself.
// It never reads or changes the TTD page.
const $ = (id) => document.getElementById(id);
const CONTACT_ROWS = [
  ["email", "Email address"], ["mobile", "Mobile"], ["country", "Country"], ["state", "State"],
  ["district", "District"], ["city", "City"], ["pincode", "Pincode"], ["address", "Address"]
];

let settings;
let copied = new Set();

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
  const action = el("span", { className: "action", textContent: isDone ? "Copied" : "Copy" });
  const row = el("button", {
    type: "button",
    className: "row" + (isDone ? " done" : ""),
    ariaLabel: `Copy ${label}`
  }, [textBlock(label, shown), action]);

  row.onclick = async () => {
    try {
      await writeClipboard(value);
      copied.add(key);
      row.classList.add("done");
      action.textContent = "Copied";
      $("status").textContent = `${label} copied. Paste it with Cmd+V.`;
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

$("group").onchange = (e) => {
  settings.activeGroupId = e.target.value;
  copied = new Set();
  $("status").textContent = "Nothing copied yet";
  ttdSaveSettings(settings);
  render();
};

chrome.storage.onChanged.addListener(async (changes) => {
  if (!changes.settings) return;
  settings = await ttdLoadSettings();
  render();
});

ttdLoadSettings().then((s) => { settings = s; render(); });
