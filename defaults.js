// Shared default settings. Loaded by the content script, popup and options page.
var TTD_DEFAULTS = {
  enabled: false,         // fill only when you click Fill now (opt in to fill on page load)
  activeGroupId: "family",
  groups: [
    {
      id: "family",
      name: "Family",
      pilgrims: [
        { name: "", age: "", dob: "", gender: "Male", idType: "Aadhaar", idNumber: "" }
      ]
    }
  ],
  contact: {
    email: "", mobile: "", address: "", city: "", state: "", district: "",
    pincode: "", country: "India", pan: "", gothram: ""
  },
  customSelectors: "",    // optional JSON, see README
  alerts: {
    enabled: true,
    intervalMin: 30,      // how often to check TTD announcements (minimum 10)
    remindBeforeMin: 10,  // reminder before a booking window opens
    topics: "special entry darshan, accommodation, arjitha, srivani, seva"  // "all" for everything
  }
};

// The paste shortcut to show in messages.
var TTD_PASTE_KEY = /mac/i.test(navigator.platform || "") ? "Cmd+V" : "Ctrl+V";

// Guided paste is on for two hours after you switch it on, so it can't be left running by accident.
var TTD_GUIDED_MS = 2 * 60 * 60 * 1000;
function ttdGuidedOn(guidedAt) {
  return !!guidedAt && Date.now() - guidedAt < TTD_GUIDED_MS;
}

function ttdLoadSettings() {
  return new Promise((resolve) => {
    chrome.storage.local.get("settings", (res) => {
      const s = Object.assign({}, TTD_DEFAULTS, res.settings || {});
      s.contact = Object.assign({}, TTD_DEFAULTS.contact, s.contact || {});
      s.alerts = Object.assign({}, TTD_DEFAULTS.alerts, s.alerts || {});
      resolve(s);
    });
  });
}

function ttdSaveSettings(settings) {
  return new Promise((resolve) => chrome.storage.local.set({ settings }, resolve));
}
