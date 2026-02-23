# Signal API Inspector

[![GitHub](https://img.shields.io/badge/GitHub-webauthn--signal--inspector-blue)](https://github.com/msroz/webauthn-signal-inspector)

A Chrome extension that hooks into [Passkeys Signal API](https://w3c.github.io/webauthn/#sctn-signal-methods) calls (`signalUnknownCredential`, `signalAllAcceptedCredentials`, `signalCurrentUserDetails`) and visualizes them in real-time via a DevTools panel.

![](./doc/devtools.png)

## Installation

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select this directory

## Usage

1. Open DevTools on any HTTPS page (F12)
2. Select the **Signal API** tab
3. Signal API calls on the page will appear in real-time

### Test call

Run the following in the DevTools Console:

```js
await PublicKeyCredential.signalUnknownCredential({
  rpId: location.hostname,
  credentialId: 'dGVzdC1jcmVkZW50aWFs'
});
```

## Features

- **Table view** — Status (success/failure), timestamp, method name (color-coded badge), rpId, URL
- **Detail expand** — Click a row to reveal the full parameter JSON
- **Toolbar** — Clear button, auto-scroll toggle, call count
- **Badge** — Per-tab call count shown on the extension icon
- **Dark / Light mode** — Follows OS preference

## Supported APIs

| Method | Badge color |
|---|---|
| `signalUnknownCredential` | Red |
| `signalAllAcceptedCredentials` | Blue |
| `signalCurrentUserDetails` | Purple |

## License

MIT
