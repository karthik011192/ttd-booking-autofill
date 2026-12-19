const $ = (id) => document.getElementById(id);
let settings;

function showWho() {
  const g = settings.groups.find((x) => x.id === settings.activeGroupId) || settings.groups[0];
  const names = (g?.pilgrims || []).map((p) => p.name).filter(Boolean);
  $("who").textContent = names.length ? names.join(", ") : "No pilgrims saved yet";
}

ttdLoadSettings().then((s) => {
  settings = s;
  settings.groups.forEach((g) =>
    $("group").append(Object.assign(document.createElement("option"), {
      value: g.id, textContent: g.name, selected: g.id === settings.activeGroupId
    }))
  );
  ["enabled"].forEach((k) => ($(k).checked = settings[k]));
  showWho();
});

$("group").onchange = (e) => { settings.activeGroupId = e.target.value; showWho(); ttdSaveSettings(settings); };
["enabled"].forEach((k) =>
  $(k).addEventListener("change", (e) => { settings[k] = e.target.checked; ttdSaveSettings(settings); })
);

// Put the latest extension code into the open page (all frames), so no page refresh is needed.
// Only TTD pages: the extension has no access to any other site.
const TTD_PAGE = /^https?:\/\/([a-z0-9-]+\.)*(ttdevasthanams|tirupatibalaji)\.ap\.gov\.in\//;
async function loadLatest(tab) {
  if (!TTD_PAGE.test(tab.url || "")) throw new Error("open a TTD booking page first");
  await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["defaults.js", "content.js"] });
}

$("fill").onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await loadLatest(tab);
    await chrome.tabs.sendMessage(tab.id, { type: "ttd-fill-now" });
    window.close();
  } catch {
    $("msg").textContent = "Open a TTD booking page first.";
  }
};

$("options").onclick = (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); };

// ---- Announcements ----
function ago(t) {
  if (!t) return "never";
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "just now" : m < 60 ? m + " min ago" : Math.round(m / 60) + " h ago";
}

function renderAnnouncements(a) {
  const box = $("ann");
  box.innerHTML = "";
  if (!a) { $("annMeta").textContent = "Not checked yet"; return; }
  $("annMeta").textContent = (a.error ? "Couldn't reach TTD (" + a.error + "). " : "") + "Checked " + ago(a.lastChecked);
  const unread = new Set(a.unread || []);
  const items = [...(a.items || [])].sort((x, y) => (unread.has(y.id) - unread.has(x.id)) || ((y.opensAt || 0) - (x.opensAt || 0)));
  for (const it of items) {
    const link = Object.assign(document.createElement("a"), { className: "item" + (unread.has(it.id) ? " new" : ""), href: it.link, target: "_blank" });
    link.append(Object.assign(document.createElement("b"), { textContent: it.title }), document.createTextNode(it.text));
    if (it.opensAt && it.opensAt > Date.now()) {
      link.append(Object.assign(document.createElement("div"), {
        className: "opens",
        textContent: "Opens " + new Date(it.opensAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })
      }));
    }
    box.append(link);
  }
}

chrome.storage.local.get("announce", ({ announce }) => {
  renderAnnouncements(announce);
  if (announce?.unread?.length) chrome.runtime.sendMessage({ type: "ttd-mark-read" });
});

$("refresh").onclick = async () => {
  $("annMeta").textContent = "Checking…";
  renderAnnouncements(await chrome.runtime.sendMessage({ type: "ttd-check-announcements" }));
};

// Troubleshooting: copy a snapshot of the page's form fields (values blanked).
$("debug").onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    await loadLatest(tab);
    const info = await chrome.tabs.sendMessage(tab.id, { type: "ttd-debug" }, { frameId: 0 });
    if (!info) throw new Error("no answer from the page");
    await navigator.clipboard.writeText(JSON.stringify(info, null, 1));
    $("msg").textContent = "Copied. Paste it into a GitHub issue.";
  } catch (e) {
    $("msg").textContent = "Couldn't read this page: " + (e.message || e);
  }
};

// Chrome only opens the side panel directly from a click, so get the window id up front.
let popupWindowId;
chrome.windows.getCurrent((w) => { popupWindowId = w.id; });
$("copyPanel").onclick = () => {
  chrome.sidePanel.open({ windowId: popupWindowId })
    .then(() => window.close())
    .catch((e) => { $("msg").textContent = "Couldn't open the panel: " + (e.message || e); });
};
