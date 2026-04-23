# TikTok `x-mssdk-info` Header — Encrypt & Decrypt

> **For educational and research purposes only.** This project exists to study TikTok's `x-mssdk-info` header encryption mechanism. Do not use it for any activity that violates TikTok's Terms of Service.
>
> **Verified working as of April 23, 2026.**

> **This is a free version** published on GitHub. Source: [github.com/NacobLab/tiktok-mssdk](https://github.com/NacobLab/tiktok-mssdk)

---

## Contact & DMCA

If you are a representative of **TikTok / ByteDance** (or any other rightsholder) and believe this repository infringes on your intellectual property, please contact me directly and I will take it down immediately — no legal process needed.

| | |
|---|---|
| **Telegram** | [@nacoblabs](https://t.me/nacoblabs) |
| **GitHub** | [NacobLab](https://github.com/NacobLab) |

I respect intellectual property rights and will comply with any legitimate takedown request promptly.

---

## What is `x-mssdk-info`?

The `x-mssdk-info` header is sent by TikTok's web client on certain API requests. It contains an **encrypted JSON payload** with browser/device fingerprint data that TikTok uses for bot detection and device identification.

This module provides a clean `encrypt()` and `decrypt()` implementation of the header format.

---

## How the Encryption Works

The header uses **XXTEA** (Corrected Block TEA) with a custom base64 alphabet. Here's the full pipeline:

### Encryption Pipeline

```
JSON payload
    │
    ▼
JSON.stringify()
    │
    ▼
UTF-8 encode
    │
    ▼
XXTEA encrypt (key = 4-char prefix)
    │
    ▼
Custom Base64 encode (alphabet: A-Z a-z 0-9 - .)
    │
    ▼
Prepend 4-char prefix
    │
    ▼
Final header value: [prefix][base64_ciphertext]
```

### Decryption Pipeline (reverse)

```
Header value: "aBc1<base64_ciphertext>"
    │
    ▼
Extract prefix (first 4 chars) → "aBc1" (this IS the key)
    │
    ▼
Extract payload (remaining chars, strip trailing '=')
    │
    ▼
Custom Base64 decode
    │
    ▼
XXTEA decrypt (key = prefix)
    │
    ▼
JSON.parse()
    │
    ▼
Decrypted object
```

### Key Details

| Component | Detail |
|---|---|
| **Cipher** | XXTEA (Corrected Block TEA) |
| **Key** | First 4 characters of the header (the "prefix") |
| **Key generation** | Random 4-char string from `[a-zA-Z0-9]` |
| **Base64 alphabet** | `ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-.` |
| **XXTEA delta** | `0x9E3779B9` (golden ratio constant) |
| **Data encoding** | UTF-8 → 32-bit little-endian words with length appended |

---

## Decrypted Header Fields

When you decrypt the `x-mssdk-info` header, you get a JSON object with these top-level fields:

### `navigator` — Browser navigator properties

| Field | Type | Description |
|---|---|---|
| `appCodeName` | string | Always `"Mozilla"` for modern browsers |
| `appName` | string | Always `"Netscape"` for modern browsers |
| `platform` | string | OS platform — `"MacIntel"`, `"Win32"`, `"Linux x86_64"`, etc. |
| `product` | string | Always `"Gecko"` |
| `productSub` | string | Build date — `"20030107"` for Chrome/Edge |
| `hardwareConcurrency` | number | Number of CPU cores — e.g. `10` |
| `cpuClass` | boolean/string | `false` on non-IE, or CPU class string |
| `maxTouchPoints` | number | `0` for desktop, `>0` for touch devices |
| `oscpu` | boolean/string | `false` on non-Firefox, or OS+CPU string |
| `vendor` | string | `"Google Inc."` (Chrome), `"Apple Computer, Inc."` (Safari), `""` (Firefox) |
| `vendorSub` | string | Always empty |
| `doNotTrack` | boolean/string | Do Not Track setting |
| `vibrate` | boolean | Whether `navigator.vibrate` exists |
| `credentials` | boolean | Whether Credential Management API exists |
| `storage` | boolean | Whether `navigator.storage` exists |
| `requestMediaKeySystemAccess` | boolean | Whether EME (Encrypted Media Extensions) exists |
| `bluetooth` | boolean | Whether Web Bluetooth API exists |

### `window` — Window/screen properties

| Field | Type | Description |
|---|---|---|
| `Image` | boolean | Whether `window.Image` constructor exists |
| `innerHeight` | number | Viewport height in pixels — e.g. `803` |
| `innerWidth` | number | Viewport width in pixels — e.g. `463` |
| `screenX` | number | Window X position on screen |
| `screenY` | number | Window Y position on screen |
| `isSecureContext` | boolean | `true` if HTTPS |
| `devicePixelRatio` | number | Display scaling — `1` (1x), `2` (Retina), `3` (high-DPI mobile) |
| `toolbar` | boolean | Whether toolbar is visible |
| `locationbar` | boolean | Whether location bar is visible |
| `ActiveXObject` | boolean | `false` on non-IE (IE fingerprint indicator) |
| `external` | boolean | Whether `window.external` exists |
| `mozRTCPeerConnection` | boolean | `false` on non-Firefox (Firefox fingerprint indicator) |
| `postMessage` | boolean | Whether cross-origin messaging exists |
| `webkitRequestAnimationFrame` | boolean | Whether WebKit-prefixed rAF exists (Chrome indicator) |
| `BluetoothUUID` | boolean | Whether `BluetoothUUID` exists (Chromium indicator) |
| `netscape` | boolean | `false` on non-Firefox |

### `document` — Document properties

| Field | Type | Description |
|---|---|---|
| `characterSet` | string | Document encoding — `"UTF-8"` |
| `compatMode` | string | `"CSS1Compat"` (standards mode) or `"BackCompat"` (quirks) |
| `documentMode` | boolean/number | `false` on non-IE, or IE document mode number |
| `layers` | boolean | `false` — legacy Netscape check |
| `images` | boolean | Whether `document.images` collection exists |
| `location` | string | Current hostname — e.g. `"www.tiktok.com"` |

### `webgl` — WebGL renderer info

| Field | Type | Description |
|---|---|---|
| (object) | object | WebGL vendor/renderer strings when available, empty `{}` when blocked or unavailable |

### `gpu` — GPU identifier

| Field | Type | Description |
|---|---|---|
| (string) | string | GPU renderer string from WebGL, empty string when unavailable |

### `plugins` — Installed browser plugins

| Field | Type | Description |
|---|---|---|
| (string) | string | Concatenated plugin list separated by `##`. Each entry contains: plugin name, filename, and MIME types |

### `timestamp` — Collection timestamp

| Field | Type | Description |
|---|---|---|
| (number) | number | Unix timestamp in milliseconds when the fingerprint was collected — e.g. `1745963436965` |

---

## Usage

### Install

No dependencies required — pure Node.js.

```bash
git clone https://github.com/NacobLab/tiktok-mssdk.git
cd tiktok-mssdk
```

### Decrypt a header

```javascript
const { decrypt } = require("./mssdk");

const header = "aBc1fDeXQ5QoTvRAc0Cs1-..."; // full x-mssdk-info value
const result = decrypt(header);
console.log(result);
```

Output:

```json
{
  "navigator": {
    "appCodeName": "Mozilla",
    "appName": "Netscape",
    "platform": "Win32",
    "hardwareConcurrency": 8,
    ...
  },
  "window": {
    "innerHeight": 900,
    "innerWidth": 1440,
    "devicePixelRatio": 1,
    ...
  },
  "document": {
    "characterSet": "UTF-8",
    "location": "www.tiktok.com"
  },
  "timestamp": 1745443200000
}
```

### Encrypt a payload

```javascript
const { encrypt } = require("./mssdk");

const payload = {
  navigator: { platform: "MacIntel", hardwareConcurrency: 10 },
  window: { innerHeight: 803, innerWidth: 463 },
  document: { location: "www.tiktok.com" },
  timestamp: Date.now()
};

const header = encrypt(payload);
// → "xK9m<base64 ciphertext>"
```

### Encrypt with a specific prefix (key)

```javascript
const header = encrypt(payload, "aBc1");
```

### Decrypt from the command line

Create a file called `run.js`:

```javascript
const { decrypt } = require("./mssdk");
const fs = require("fs");

const input = process.argv[2]
  ? process.argv[2]
  : fs.readFileSync("sample.txt", "utf8").trim();

const result = decrypt(input);
console.log(JSON.stringify(result, null, 2));
```

Then run:

```bash
node run.js                          # reads from sample.txt
node run.js "aBc1fDeXQ5Qo..."       # pass header directly as argument
```

### Use in your own project

```javascript
const { encrypt, decrypt } = require("./mssdk");

const header = getHeaderFromRequest();
const fingerprint = decrypt(header);

if (fingerprint) {
  console.log("Platform:", fingerprint.navigator.platform);
  console.log("Screen:", fingerprint.window.innerWidth, "x", fingerprint.window.innerHeight);
  console.log("Collected at:", new Date(fingerprint.timestamp));
}

const newHeader = encrypt(fingerprint);
```

---

## Project Structure

```
tiktok-mssdk/
├── mssdk.js        ← Core encrypt/decrypt module (require this)
├── sample.txt      ← Example x-mssdk-info header value
├── README.md       ← This file
└── LICENSE          ← MIT License
```

---

## How TikTok Uses This Header

1. The TikTok web client collects browser/device fingerprint data (navigator, window, document properties, WebGL info, plugins, etc.)
2. It serializes this data as JSON
3. It generates a random 4-character prefix from `[a-zA-Z0-9]`
4. It uses that prefix as an XXTEA key to encrypt the JSON string
5. It encodes the ciphertext with a custom base64 alphabet
6. It prepends the prefix to the encoded string
7. The result is sent as the `x-mssdk-info` HTTP header

The server can trivially decrypt it (the key is the first 4 characters), so the encryption is **not for secrecy** — it's to make casual inspection harder and to ensure the data was generated by their SDK code.

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

> **Educational use only.** This project is intended for learning about browser fingerprinting and header encryption mechanisms. The authors do not endorse or encourage any activity that violates TikTok's Terms of Service.

---

## Contact

For questions, issues, DMCA requests, or anything else:

- **Telegram:** [@nacoblabs](https://t.me/nacoblabs)
- **GitHub:** [NacobLab](https://github.com/NacobLab)

**Free version** — [github.com/NacobLab/tiktok-mssdk](https://github.com/NacobLab/tiktok-mssdk)
