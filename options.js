const $ = (id) => document.getElementById(id);
const GENDERS = ["Male", "Female", "Transgender"];
const ID_TYPES = ["Aadhaar", "Passport", "Voter ID", "PAN", "Driving Licence", "Ration Card"];
const CONTACT_FIELDS = [
  ["email", "Email"], ["mobile", "Mobile"], ["address", "Address"], ["city", "City"],
  ["district", "District"], ["state", "State"], ["pincode", "Pincode"], ["country", "Country"],
  ["pan", "PAN (donations)"], ["gothram", "Gothram (sevas)"]
];

let settings;

function el(tag, attrs = {}, children = []) {
  const e = document.createElement(tag);
  Object.assign(e, attrs);
  children.forEach((c) => e.append(c));
  return e;
}

function selectOf(options, value) {
  const s = el("select");
  options.forEach((o) => s.append(el("option", { value: o, textContent: o, selected: o === value })));
  return s;
}

function activeGroup() {
  return settings.groups.find((g) => g.id === settings.activeGroupId) || settings.groups[0];
}

function renderGroups() {
  const sel = $("groupSelect");
  sel.innerHTML = "";
  settings.groups.forEach((g) =>
    sel.append(el("option", { value: g.id, textContent: g.name, selected: g.id === activeGroup().id }))
  );
  $("groupName").value = activeGroup().name;
  renderPilgrims();
}

function renderPilgrims() {
  const body = $("pilgrims");
  body.innerHTML = "";
  activeGroup().pilgrims.forEach((p, i) => {
    const name = el("input", { value: p.name });
    const age = el("input", { value: p.age, type: "number", min: 0, max: 120 });
    const dob = el("input", { value: p.dob || "", type: "date" });
    const gender = selectOf(GENDERS, p.gender);
    const idType = selectOf(ID_TYPES, p.idType);
    const idNumber = el("input", { value: p.idNumber });
    const remove = el("button", { textContent: "Remove", className: "danger" });
    const sync = () => Object.assign(p, {
      name: name.value.trim(), age: age.value, dob: dob.value, gender: gender.value,
      idType: idType.value, idNumber: idNumber.value.trim()
    });
    // Fill age from date of birth when age is blank.
    dob.addEventListener("change", () => {
      if (!age.value && dob.value) {
        const d = new Date(dob.value), now = new Date();
        let a = now.getFullYear() - d.getFullYear();
        if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) a--;
        age.value = a;
      }
    });
    [name, age, dob, gender, idType, idNumber].forEach((x) => x.addEventListener("input", sync));
    [dob, gender, idType].forEach((x) => x.addEventListener("change", sync));
    remove.onclick = () => { activeGroup().pilgrims.splice(i, 1); renderPilgrims(); };
    body.append(el("tr", {}, [name, age, dob, gender, idType, idNumber, remove].map((c) => el("td", {}, [c]))));
  });
}

function renderContact() {
  const box = $("contact");
  box.innerHTML = "";
  CONTACT_FIELDS.forEach(([key, label]) => {
    const input = el("input", { value: settings.contact[key] || "" });
    input.addEventListener("input", () => (settings.contact[key] = input.value.trim()));
    box.append(el("div", {}, [el("label", { textContent: label }), input]));
  });
}

function renderAll() {
  $("enabled").checked = settings.enabled;
  $("customSelectors").value = settings.customSelectors || "";
  $("alertsEnabled").checked = settings.alerts.enabled;
  $("alertsInterval").value = settings.alerts.intervalMin;
  $("alertsRemind").value = settings.alerts.remindBeforeMin;
  $("alertsTopics").value = settings.alerts.topics;
  renderGroups();
  renderContact();
}

function status(msg) {
  $("status").textContent = msg;
  setTimeout(() => ($("status").textContent = ""), 2500);
}

$("groupSelect").onchange = (e) => { settings.activeGroupId = e.target.value; renderGroups(); };
$("groupName").oninput = (e) => {
  activeGroup().name = e.target.value;
  $("groupSelect").selectedOptions[0].textContent = e.target.value;
};
$("addGroup").onclick = () => {
  const id = "g" + Date.now();
  settings.groups.push({ id, name: "New group", pilgrims: [{ name: "", age: "", dob: "", gender: "Male", idType: "Aadhaar", idNumber: "" }] });
  settings.activeGroupId = id;
  renderGroups();
};
$("deleteGroup").onclick = () => {
  if (settings.groups.length === 1) return status("Keep at least one group");
  if (!confirm(`Delete group "${activeGroup().name}"?`)) return;
  settings.groups = settings.groups.filter((g) => g.id !== activeGroup().id);
  settings.activeGroupId = settings.groups[0].id;
  renderGroups();
};
$("addPilgrim").onclick = () => {
  activeGroup().pilgrims.push({ name: "", age: "", dob: "", gender: "Male", idType: "Aadhaar", idNumber: "" });
  renderPilgrims();
};

$("save").onclick = async () => {
  const custom = $("customSelectors").value.trim();
  if (custom) {
    try { JSON.parse(custom); } catch { return status("Custom selectors is not valid JSON"); }
  }
  settings.enabled = $("enabled").checked;
  settings.customSelectors = custom;
  settings.alerts = {
    enabled: $("alertsEnabled").checked,
    intervalMin: Math.max(10, +$("alertsInterval").value || 30),
    remindBeforeMin: Math.max(1, +$("alertsRemind").value || 10),
    topics: $("alertsTopics").value.trim()
  };
  await ttdSaveSettings(settings);
  renderAll();
  status("Saved");
};

$("export").onclick = () => {
  const blob = new Blob([JSON.stringify(settings, null, 2)], { type: "application/json" });
  el("a", { href: URL.createObjectURL(blob), download: "ttd-autofill-settings.json" }).click();
};
$("import").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    settings = Object.assign({}, TTD_DEFAULTS, JSON.parse(await file.text()));
    await ttdSaveSettings(settings);
    renderAll();
    status("Imported");
  } catch { status("Could not read that file"); }
};

ttdLoadSettings().then((s) => { settings = s; renderAll(); });
