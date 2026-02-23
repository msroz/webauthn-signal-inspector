"use strict";

function debugLog(...args) {
  const msg = args.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" ");
  console.log("[PANEL]", ...args);
  chrome.runtime.sendMessage({ type: "debug", msg: `[PANEL] ${msg}` }).catch(() => {});
}

debugLog("panel.js loaded");

const logBody = document.getElementById("log-body");
const countDisplay = document.getElementById("count-display");
const clearBtn = document.getElementById("clear-btn");
const autoscrollCheckbox = document.getElementById("autoscroll");
const tableContainer = document.getElementById("table-container");

let entryCount = 0;
const displayedIds = new Set();

// --- Connect to background with reconnection ---
const tabId = chrome.devtools.inspectedWindow.tabId;
debugLog("inspectedWindow.tabId:", tabId);
let port = null;

function connect() {
  if (!chrome.runtime?.id) return;

  try {
    debugLog("connecting with name:", `devtools-panel-${tabId}`);
    port = chrome.runtime.connect({ name: `devtools-panel-${tabId}` });

    port.onMessage.addListener((msg) => {
      debugLog("received port message:", msg.type);
      if (msg.type === "existing-logs") {
        debugLog("existing-logs count:", msg.entries.length);
        msg.entries.forEach((entry) => addRow(entry));
      }
      if (msg.type === "new-entry") {
        debugLog("new-entry:", msg.entry.method);
        addRow(msg.entry);
      }
    });

    port.onDisconnect.addListener(() => {
      port = null;
      if (!chrome.runtime?.id) return;
      debugLog("port disconnected, reconnecting in 1s...");
      setTimeout(connect, 1000);
    });

    debugLog("requesting get-logs");
    port.postMessage({ type: "get-logs" });
  } catch (e) {
    debugLog("connect error:", e.message);
    if (chrome.runtime?.id) {
      setTimeout(connect, 1000);
    }
  }
}

connect();

// --- Fallback: listen to storage changes for real-time updates ---
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "session") return;
  const key = `logs-${tabId}`;
  if (!changes[key]) return;

  const newLogs = changes[key].newValue || [];
  let added = 0;
  for (const entry of newLogs) {
    if (!displayedIds.has(entry.id)) {
      addRow(entry);
      added++;
    }
  }
  if (added > 0) {
    debugLog("storage.onChanged added", added, "entries (fallback)");
  }
});

// --- Clear button ---
clearBtn.addEventListener("click", () => {
  logBody.innerHTML = "";
  entryCount = 0;
  displayedIds.clear();
  updateCount();
  if (port) {
    port.postMessage({ type: "clear-logs" });
  }
});

// --- Add a row ---
function addRow(entry) {
  if (displayedIds.has(entry.id)) return;
  displayedIds.add(entry.id);

  const tr = document.createElement("tr");
  tr.className = "log-row";

  const time = new Date(entry.timestamp);
  const timeStr = time.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const rpId = entry.params?.rpId || "-";

  tr.innerHTML = `
    <td><span class="status-dot ${escapeAttr(entry.status)}"></span></td>
    <td title="${escapeAttr(entry.timestamp)}">${escapeHtml(timeStr)}</td>
    <td><span class="method-badge ${escapeAttr(entry.method)}">${escapeHtml(entry.method)}</span></td>
    <td title="${escapeAttr(rpId)}">${escapeHtml(rpId)}</td>
    <td title="${escapeAttr(entry.url)}">${escapeHtml(entry.url)}</td>
  `;

  const detailTr = document.createElement("tr");
  detailTr.className = "detail-row";

  let detailHtml = `<span class="label">Params:</span>\n${escapeHtml(JSON.stringify(entry.params, null, 2))}`;
  if (entry.error) {
    detailHtml += `\n\n<span class="label">Error:</span> <span class="error-text">${escapeHtml(entry.error)}</span>`;
  }

  detailTr.innerHTML = `<td colspan="5"><div class="detail-content">${detailHtml}</div></td>`;

  tr.addEventListener("click", () => {
    detailTr.classList.toggle("open");
  });

  logBody.appendChild(tr);
  logBody.appendChild(detailTr);

  entryCount++;
  updateCount();

  if (autoscrollCheckbox.checked) {
    tableContainer.scrollTop = tableContainer.scrollHeight;
  }
}

function updateCount() {
  countDisplay.textContent = `${entryCount} call${entryCount !== 1 ? "s" : ""}`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = String(str ?? "");
  return div.innerHTML;
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, "&quot;");
}
