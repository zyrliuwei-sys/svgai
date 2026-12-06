# VectorMint — Firefox Extension

A Firefox (Manifest V3) extension for the **VectorMint** AI SVG generator
(`https://aisvg-generator.com`). It lets you draft a prompt or pick an image in
the browser, then hand it straight to the site's editor — no copy/paste, no
re-typing.

## What it does

- **Toolbar popup** — a small panel with two modes:
  - **Text to SVG** — write a prompt (up to 1,600 chars) and continue to the
    generator with it pre-filled.
  - **Image to SVG** — choose, drop, or paste a PNG/JPG/WebP (up to 10 MB). The
    image is downscaled to 512 px and re-encoded as PNG before it is handed off.
- **Context menu** — select text on any page → right-click → _"Use selected
  text in VectorMint"_ opens the generator with that text as the prompt.
- The draft is passed through `browser.storage.session` (scoped to the tab it
  opens in, auto-expiring after 2 minutes), and the site's own editor is filled
  via its native setters so React picks the change up correctly.

## Layout

```
extensions/firefox/
├── manifest.json        # MV3 manifest (Firefox `browser_specific_settings`)
├── protocol.js          # shared origin/routes/limits + draft validation
├── background.js        # context menu, tab draft lifecycle, message routing
├── handoff.js           # content script: fills the site editor
├── panel.html/.js/.css  # toolbar popup UI
└── assets/              # mark.svg icon + Bricolage/Geist fonts (+ OFL licenses)
```

## Install for local use (temporary)

Pick **one** of these — each points Firefox at a `manifest.json` at its root:

1. In Firefox, open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…**.
3. Select one of:
   - `vectormint-firefox-extension.zip` — the shareable bundle (manifest at the
     zip root, so the zip loads directly, no need to unzip).
   - `dist/vectormint-firefox-<version>.xpi` — the installable package.
   - `extensions/firefox/manifest.json` — load straight from this source folder.

Temporary add-ons are removed when Firefox restarts.

## Install permanently (self-distributed)

Firefox only runs unsigned extensions permanently in Developer Edition / Nightly
(with `xpinstall.signatures.required = false`), or after signing through
[addons.mozilla.org (AMO)](https://addons.mozilla.org/developers/).

## Package

From this folder, build a loadable package:

```bash
cd extensions/firefox
./build.sh              # → ../dist/vectormint-firefox-<version>.xpi and .zip
```

`build.sh` zips the extension contents (with `manifest.json` at the archive
root) and renames it to `.xpi`, which is what Firefox installs. The `.zip` is
the same archive for AMO submission.

## Notes

- The extension targets `https://aisvg-generator.com/*` only. Change
  `protocol.js` (`VectorMint.origin`) and the `manifest.json`
  `host_permissions` / content-script `matches` together if you deploy the site
  elsewhere.
- Text/image field IDs and the "interactive header" guard in `handoff.js` are
  matched to this repo's `src/components/svg-generator.tsx` and
  `src/blocks/header.tsx`. Keep them in sync if those components change.
