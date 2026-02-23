"use strict";

const MAX_LOGS = 500;

// DevTools panel ports keyed by tabId
const devtoolsPorts = new Map();

// Badge counts per tab
const badgeCounts = new Map();

// --- Message handling ---

chrome.runtime.onMessage.addListener((message, sender) => {
  if (message.type === "debug") {
    console.log("[BG][debug]", message.msg);
    return;
  }

  if (message.type !== "signal-api-call") return;

  const tabId = sender.tab?.id;
  if (tabId == null) return;

  console.log("[BG] received signal-api-call from tab", tabId, message.method);

  const entry = {
    id: crypto.randomUUID(),
    tabId,
    method: message.method,
    params: message.params,
    status: message.status,
    error: message.error,
    timestamp: message.timestamp,
    url: message.url,
  };

  saveLog(tabId, entry).catch((e) =>
    console.error("[BG] saveLog failed:", e)
  );

  updateBadge(tabId);

  console.log("[BG] devtoolsPorts keys:", [...devtoolsPorts.keys()], "looking for tabId:", tabId);
  const port = devtoolsPorts.get(tabId);
  if (port) {
    console.log("[BG] posting new-entry to panel port");
    try {
      port.postMessage({ type: "new-entry", entry });
    } catch (e) {
      console.error("[BG] port.postMessage failed:", e);
      devtoolsPorts.delete(tabId);
    }
  } else {
    console.warn("[BG] no panel port found for tab", tabId);
  }
});

async function saveLog(tabId, entry) {
  const key = `logs-${tabId}`;
  const result = await chrome.storage.session.get(key);
  const logs = result[key] || [];
  logs.push(entry);

  if (logs.length > MAX_LOGS) {
    logs.splice(0, logs.length - MAX_LOGS);
  }

  await chrome.storage.session.set({ [key]: logs });
}

function updateBadge(tabId) {
  const count = (badgeCounts.get(tabId) || 0) + 1;
  badgeCounts.set(tabId, count);

  chrome.action.setBadgeText({ text: String(count), tabId });
  chrome.action.setBadgeBackgroundColor({ color: "#6366f1", tabId });
}

// --- DevTools port management ---

chrome.runtime.onConnect.addListener((port) => {
  console.log("[BG] onConnect:", port.name);
  const match = port.name.match(/^devtools-panel-(\d+)$/);
  if (!match) return;

  const tabId = Number(match[1]);
  console.log("[BG] panel connected for tab", tabId);
  devtoolsPorts.set(tabId, port);

  port.onMessage.addListener(async (msg) => {
    console.log("[BG] port message from panel:", msg.type, "tab:", tabId);
    try {
      if (msg.type === "get-logs") {
        const key = `logs-${tabId}`;
        const result = await chrome.storage.session.get(key);
        const entries = result[key] || [];
        console.log("[BG] sending existing-logs, count:", entries.length);
        port.postMessage({
          type: "existing-logs",
          entries,
        });
      }

      if (msg.type === "clear-logs") {
        const key = `logs-${tabId}`;
        await chrome.storage.session.remove(key);
        badgeCounts.set(tabId, 0);
        chrome.action.setBadgeText({ text: "", tabId });
      }
    } catch (e) {
      console.error("[BG] port message handler error:", e);
    }
  });

  port.onDisconnect.addListener(() => {
    console.log("[BG] panel disconnected for tab", tabId);
    devtoolsPorts.delete(tabId);
  });
});

// --- Navigation: clear badge ---

chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.frameId !== 0) return;

  const tabId = details.tabId;
  badgeCounts.set(tabId, 0);
  chrome.action.setBadgeText({ text: "", tabId });
});

// Clean up when tab is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  badgeCounts.delete(tabId);
  devtoolsPorts.delete(tabId);
  chrome.storage.session.remove(`logs-${tabId}`);
});
