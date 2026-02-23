"use strict";

(function () {
  // Double-injection guard
  if (window.__signalAPIMonitorInjected) return;
  window.__signalAPIMonitorInjected = true;

  const MSG_SOURCE = "__signal_api_monitor__";

  const METHODS = [
    "signalUnknownCredential",
    "signalAllAcceptedCredentials",
    "signalCurrentUserDetails",
  ];

  // Guard: PublicKeyCredential may not exist in insecure contexts
  if (typeof PublicKeyCredential === "undefined") return;

  METHODS.forEach((methodName) => {
    const original = PublicKeyCredential[methodName];
    if (typeof original !== "function") return;

    const wrapped = function (...args) {
      const timestamp = new Date().toISOString();
      const params = args[0];

      let serializedParams;
      try {
        serializedParams = JSON.parse(JSON.stringify(params || {}));
      } catch {
        serializedParams = { __serializationError: true };
      }

      let result;
      try {
        result = original.apply(this, args);
      } catch (syncError) {
        // Original threw synchronously — still log it, then re-throw
        window.postMessage(
          {
            source: MSG_SOURCE,
            method: methodName,
            params: serializedParams,
            status: "rejected",
            error: syncError?.message || String(syncError),
            timestamp,
            url: location.href,
          },
          "*"
        );
        throw syncError;
      }

      // Observe the promise result without interfering
      Promise.resolve(result).then(
        () => {
          window.postMessage(
            {
              source: MSG_SOURCE,
              method: methodName,
              params: serializedParams,
              status: "fulfilled",
              timestamp,
              url: location.href,
            },
            "*"
          );
        },
        (error) => {
          window.postMessage(
            {
              source: MSG_SOURCE,
              method: methodName,
              params: serializedParams,
              status: "rejected",
              error: error?.message || String(error),
              timestamp,
              url: location.href,
            },
            "*"
          );
        }
      );

      // Return original promise unchanged
      return result;
    };

    // toString spoofing
    wrapped.toString = () => original.toString();

    Object.defineProperty(PublicKeyCredential, methodName, {
      value: wrapped,
      writable: true,
      configurable: true,
    });
  });
})();
