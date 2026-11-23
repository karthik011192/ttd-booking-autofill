// TTD announcements watcher (runs in the background service worker).
// Reads TTD's public "latest updates" feed, notifies on new or changed items that
// match your topics, and reminds you shortly before a booking window opens.
const TTD_ORIGIN = "https://ttdevasthanams.ap.gov.in";
const FEED_URL = TTD_ORIGIN + "/cms/api/universal-latest-updates?populate=*";

// Markdown "[Click Here](/path)" -> plain text.
function plainText(md) {
  return (md || "")
    .replace(/\[([^\]]*)\]\(([^)]*)\)/g, "")
    .replace(/\*\*/g, "")
    .replace(/\bplease\s*$/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.\s]*please\.?$/i, ".");
}

function linkOf(u) {
  const md = (u.data || "").match(/\]\(([^)]+)\)/);
  const raw = u.redirectionLink || (md && md[1]) || "/home/dashboard";
  return raw.startsWith("http") ? raw : TTD_ORIGIN + (raw.startsWith("/") ? "" : "/") + raw;
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return String(h);
}

// "w.e.f. 24.10.2026, 03:00 PM" / "from 06.11.2026 at 03:00 PM" / "between 10:00 a.m. ... on 12.11.2026"
function releaseTime(text) {
  let m = text.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})[,\s]*(?:at\s*)?(\d{1,2})[:.](\d{2})\s*(a\.?m\.?|p\.?m\.?)/i);
  if (!m) {
    // First time mentioned is the opening time, e.g. "between 10:00 a.m. and 4:00 p.m. on 12.11.2026".
    const t = text.match(/(\d{1,2})[:.](\d{2})\s*(a\.?m\.?|p\.?m\.?).{0,40}?\bon\s*(\d{1,2})\.(\d{1,2})\.(\d{4})/i);
    if (t) m = [null, t[4], t[5], t[6], t[1], t[2], t[3]];
  }
  if (!m) return null;
  let [, d, mo, y, h, mi, ap] = m;
  h = +h % 12 + (/p/i.test(ap) ? 12 : 0);
  // TTD times are IST (UTC+5:30).
  const utc = Date.UTC(+y, +mo - 1, +d, h, +mi) - 330 * 60000;
  return isNaN(utc) ? null : utc;
}

function matchesTopics(item, topics) {
  const list = (topics || "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (!list.length || list.includes("all")) return true;
  const hay = (item.title + " " + item.text).toLowerCase();
  return list.some((t) => hay.includes(t));
}

async function fetchAnnouncements() {
  const res = await fetch(FEED_URL, { credentials: "omit", cache: "no-store" });
  if (!res.ok) throw new Error("TTD feed " + res.status);
  const json = await res.json();
  const items = [];
  for (const group of json.data || []) {
    for (const u of group.attributes?.update || []) {
      const text = plainText(u.data);
      if (!text) continue;
      items.push({
        id: String(u.id),
        title: (u.cta || "TTD update").trim(),
        text,
        link: linkOf(u),
        opensAt: releaseTime(text),
        hash: hash(text)
      });
    }
  }
  return items;
}

function notify(id, title, message, link) {
  chrome.notifications.create("ttd|" + id + "|" + Date.now(), {
    type: "basic",
    iconUrl: "icon128.png",
    title,
    message: message.slice(0, 300),
    priority: 2,
    requireInteraction: /opens in/i.test(title)
  });
  chrome.storage.local.get("noteLinks", ({ noteLinks = {} }) => {
    noteLinks[id] = link;
    chrome.storage.local.set({ noteLinks });
  });
}

async function checkAnnouncements({ manual = false } = {}) {
  const settings = await ttdLoadSettings();
  const alerts = Object.assign({}, TTD_DEFAULTS.alerts, settings.alerts || {});
  const { announce = { seen: {}, items: [], unread: [] } } = await chrome.storage.local.get("announce");
  const firstRun = !Object.keys(announce.seen || {}).length;

  let items;
  try {
    items = await fetchAnnouncements();
  } catch (e) {
    announce.error = String(e.message || e);
    announce.lastChecked = Date.now();
    await chrome.storage.local.set({ announce });
    return announce;
  }

  const fresh = items.filter((it) => announce.seen[it.id] !== it.hash);
  const relevant = fresh.filter((it) => matchesTopics(it, alerts.topics));

  if (alerts.enabled && !firstRun) {
    for (const it of relevant.slice(0, 5)) notify(it.id, "TTD: " + it.title, it.text, it.link);
    if (relevant.length > 5) notify("more", "TTD: " + (relevant.length - 5) + " more updates", "Open the extension to see them.", TTD_ORIGIN + "/home/dashboard");
  } else if (firstRun && alerts.enabled) {
    notify("start", "TTD alerts are on", `Watching ${items.length} announcements. You'll be told when something new is posted.`, TTD_ORIGIN + "/home/dashboard");
  }

  // Reminders shortly before a booking window opens.
  if (alerts.enabled) {
    for (const it of items) {
      if (!it.opensAt || !matchesTopics(it, alerts.topics)) continue;
      const when = it.opensAt - (alerts.remindBeforeMin || 10) * 60000;
      if (when > Date.now()) chrome.alarms.create("remind|" + it.id + "|" + it.hash, { when });
    }
  }

  const unread = new Set(firstRun ? [] : announce.unread || []);
  if (!firstRun) relevant.forEach((it) => unread.add(it.id));
  const next = {
    seen: Object.fromEntries(items.map((it) => [it.id, it.hash])),
    items,
    unread: [...unread].filter((id) => items.some((it) => it.id === id)),
    lastChecked: Date.now(),
    error: null
  };
  await chrome.storage.local.set({ announce: next });
  updateBadge(next.unread.length);
  return next;
}

function updateBadge(n) {
  chrome.action.setBadgeBackgroundColor({ color: "#b4530a" });
  chrome.action.setBadgeText({ text: n ? String(n) : "" });
}

async function scheduleAnnouncementChecks() {
  const settings = await ttdLoadSettings();
  const alerts = Object.assign({}, TTD_DEFAULTS.alerts, settings.alerts || {});
  await chrome.alarms.clear("ttd-check");
  if (alerts.enabled) chrome.alarms.create("ttd-check", { delayInMinutes: 0.1, periodInMinutes: Math.max(10, +alerts.intervalMin || 30) });
}

async function onReminder(alarmName) {
  const [, id] = alarmName.split("|");
  const { announce } = await chrome.storage.local.get("announce");
  const it = announce?.items?.find((x) => x.id === id);
  if (!it) return;
  const mins = Math.round((it.opensAt - Date.now()) / 60000);
  notify(id + "-remind", `TTD: ${it.title} opens in ${Math.max(mins, 0)} min`, "Log in now and open the booking page so the autofill is ready.", it.link);
}
