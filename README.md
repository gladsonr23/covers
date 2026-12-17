<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-wordmark-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="public/brand/logo-wordmark-light.svg" />
    <img src="public/brand/logo-wordmark-light.svg" alt="Pressed" width="350" />
  </picture>
  <h1>Press your own.</h1>
  <p>Make square cover art in your browser with your photos and your point of view.</p>
</div>

## Features

- Start from MBDTF or Duotone templates.
- Reposition and zoom photos, adjust mosaic blocks or grain, edit colors and text, and export 3000 × 3000 PNGs.
- MBDTF includes the supplied Parental Advisory badge in the lower-right of the cover artwork.
- Edit and export photos locally in your browser. Optional background removal sends the selected photo to Bria through a local Python service.
- Use bundled Inter fonts for offline canvas rendering.

[How to add a template](#how-to-add-a-template)

## Roadmap

| Version | Engine features | Templates | Status |
| --- | --- | --- | --- |
| **v1.0** | Canvas renderer, photo crop and zoom, editable text, mosaic adjustment, PNG export, printed-comic UI, Pressed logo, and sticker tools | MBDTF with Parental Advisory badge, Duotone | **Done** |
| **v1.1** | Reuse the existing renderer and filters | Clear Case, Polaroid, Boarding Pass with a decorative barcode | Next |
| **v1.2** | Scannable barcode and QR drawing, rounded photo slots | Rookie trading card, Concert ticket stub | Planned |
| **v1.3** | Fictional ID fields and hologram strip | Stark-style ID, fictional lab ID | Planned |
| **v2.0** | Tint, vignette, stronger grain, halftone, and soft color grade | Soft Pastel Cover, Loud Red, Night Tint, Pastel Pop, Travel Guide | Planned |
| **v2.1** | Move and resize text and stickers, layer order, snapping, undo/redo, keyboard positioning, and local save/resume | Now Playing card, Mixtape J-card, Cassette label, Tour poster | Planned |
| **v2.2** | Custom font picker and typography controls | Typography options for existing templates | Planned |
| **v3.0** | Import a user-provided Spotify data export locally, with no account connection | Top-tracks Receipt, Pack-opening of your top songs | Planned |
| **v3.1** | 3D tilt and mockup rendering | Vinyl sleeve, tilting trading cards | Planned |
| **v4.0** | Gallery search, installable PWA, settings-only share links, and downloadable local project files | More templates | Planned |

Images stay in the browser for editing and export. Share links are planned to contain design settings only, with photos kept local.

## Run locally

1. Install Node.js, npm, and Python 3.11 or newer.
2. In PowerShell, create and activate a Python environment, then install the service dependencies.

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install -r requirements.txt
   Copy-Item .env.example .env
   ```

3. Add your Bria API token to `.env` as `BRIA_API_TOKEN=...`. Keep this file private.
4. Start the Python service in one terminal.

   ```powershell
   python server/app.py
   ```

5. In a second terminal, install and start the Vite app.

   ```powershell
   npm install
   npm run dev
   ```

6. Open the local URL Vite prints, usually `http://localhost:5173/`.

Background removal sends the selected image to Bria and uses your API credits. Bria's documentation says inputs are not retained beyond processing and result URLs are temporary, with a default three-day retention that can vary by organization. The Python service holds the API token, downloads the result, and relays the PNG to the browser without saving image files locally. See [Bria asset retention](https://docs.bria.ai/getting-started/asset-retention).

Run unit tests with `npm test`, the browser preview/upload/export smoke test with `npm run test:e2e` (Google Chrome must be installed), and a production build with `npm run build`.

Regenerate the brand PNGs and outlined wordmark with `npm run build:brand`.

## How to add a template

1. Create `src/templates/<your-id>.ts` and export a `Template` object.
2. Add its import and object to `src/templates/index.ts`.
3. Add text placeholders only for field IDs declared on that template. Add slider controls through the template's optional `adjustments` list.

The editor discovers controls and renders thumbnails from the registry. No renderer changes are needed for a new template that uses the documented layer and filter types.

## Brand assets

The outlined dark and light lockups are `logo-wordmark-dark.svg` and `logo-wordmark-light.svg` in `public/brand`. The P mark uses a vinyl record face with visible grooves, a center label, and spindle. `logo-mark.svg` is used in the editor header. `favicon-light.svg` and `favicon-dark.svg` are selected for the system color scheme, with `favicon.svg` as the default. App icons are `apple-touch-icon.png`, `icon-192.png`, and `icon-512.png`. Social previews use `og-image.png`.

Dark and light PNG previews of the lockup and mark at 16, 32, and 128 pixels are in `public/brand/previews`. The printed-paper texture and seeded city skyline are `comic-paper.svg` and `comic-city.svg`; regenerate the skyline with `node scripts/build-comic-art.mjs`. Regenerate the outlined logo, icons, OG image, and previews with `npm run build:brand`. The lockup paths are generated from Inter SemiBold 600 using the locally bundled `@fontsource/inter` font and `opentype.js`, so the SVGs need no font at runtime.

## Fonts, photos, and license

Bangers, Anton, Comic Neue, and Inter are bundled from `@fontsource` packages and loaded locally. Bangers and Anton provide the display lettering and labels; Comic Neue styles the interface; Inter remains available for canvas artwork. The renderer waits for template fonts before drawing. Uploaded images are checked, downscaled to a 4000-pixel maximum long side, and held in browser memory. The source object URL is revoked after decoding, and download URLs are revoked after the file is saved. Images remain in the browser unless background removal is explicitly requested.

MIT. Pressed is a fan-made tool. Not affiliated with any artist, label or studio.
