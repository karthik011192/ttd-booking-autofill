importScripts("defaults.js", "announcements.js");

// Keyboard shortcut (Alt+Shift+F by default) -> tell the active tab to fill now.
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "fill-now") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !/^https?:\/\/([a-z0-9-]+\.)*(ttdevasthanams|tirupatibalaji)\.ap\.gov\.in\//.test(tab.url || "")) return;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["defaults.js", "content.js"] });
    await chrome.tabs.sendMessage(tab.id, { type: "ttd-fill-now" });
  } catch {}
});

// Announcement checks.
chrome.runtime.onInstalled.addListener(scheduleAnnouncementChecks);
chrome.runtime.onStartup.addListener(scheduleAnnouncementChecks);
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "ttd-check") checkAnnouncements();
  else if (alarm.name.startsWith("remind|")) onReminder(alarm.name);
});
chrome.storage.onChanged.addListener((changes) => {
  if (changes.settings) {
    const a = JSON.stringify(changes.settings.oldValue?.alerts), b = JSON.stringify(changes.settings.newValue?.alerts);
    if (a !== b) scheduleAnnouncementChecks();
  }
});

// Clicking a notification opens the related TTD page.
chrome.notifications.onClicked.addListener(async (noteId) => {
  const [, id] = noteId.split("|");
  const { noteLinks = {} } = await chrome.storage.local.get("noteLinks");
  chrome.tabs.create({ url: noteLinks[id] || noteLinks[id.replace(/-remind$/, "")] || TTD_ORIGIN + "/home/dashboard" });
  chrome.notifications.clear(noteId);
});

// Popup asks for a check now / marks items read.
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === "ttd-check-announcements") {
    checkAnnouncements({ manual: true }).then(reply);
    return true;
  }
  if (msg?.type === "ttd-mark-read") {
    chrome.storage.local.get("announce", ({ announce }) => {
      if (announce) { announce.unread = []; chrome.storage.local.set({ announce }); }
      updateBadge(0);
      reply({ ok: true });
    });
    return true;
  }
});
