"use strict";

(function () {
  const MSG_SOURCE = "__signal_api_monitor__";

  const ALLOWED_METHODS = new Set([
    "signalUnknownCredential",
    "signalAllAcceptedCredentials",
    "signalCurrentUserDetails",
  ]);

  window.addEventListener("message", (event) => {
    // Only accept messages from the same window
    if (event.source !== window) return;

    const data = event.data;
    if (!data || data.source !== MSG_SOURCE) return;

    // Validate method name against whitelist
    if (!ALLOWED_METHODS.has(data.method)) return;

    // Extension context may be invalidated after extension reload
    if (!chrome.runtime?.id) return;

    // Forward to background service worker
    chrome.runtime
      .sendMessage({
        type: "signal-api-call",
        method: data.method,
        params: data.params,
        status: data.status,
        error: data.error,
        timestamp: data.timestamp,
        url: data.url,
      })
      .catch(() => {
        // Service worker may not be ready; ignore
      });
  });
})();
