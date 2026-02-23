"use strict";

chrome.runtime
  .sendMessage({ type: "debug", msg: "devtools.js loaded" })
  .catch(() => {});

chrome.devtools.panels.create("Signal API", "", "panel.html", (panel) => {
  chrome.runtime
    .sendMessage({
      type: "debug",
      msg: panel
        ? "panel created OK"
        : "panel creation returned null/undefined",
    })
    .catch(() => {});
});
