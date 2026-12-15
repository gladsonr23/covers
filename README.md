<div align="center">
  <img src="public/brand/logo-wordmark-light.svg" alt="Pressed" width="350" />
  <h1>Press your own.</h1>
  <p>Make square cover art in your browser with your photos and your point of view.</p>
</div>

## Features

- Start from Black Square or Duotone templates.
- Edit text and colors, reposition and zoom photos, adjust grain, and export 3000 × 3000 PNGs.
- Process photos entirely on your device. Pressed has no accounts, backend, or photo uploads.
- Use bundled Inter fonts for offline canvas rendering.

[How to add a template](#how-to-add-a-template)

## Run locally

1. Install Node.js and npm.
2. Install the project dependencies with `npm install`.
3. Start the development server with `npm run dev`.
4. Run unit tests with `npm test`, the browser preview/upload/export smoke test with `npm run test:e2e` (Google Chrome must be installed), and a production build with `npm run build`.

Regenerate the brand PNGs and outlined wordmark with `npm run build:brand`.

## Template format

Each template is a typed TypeScript object in `src/templates/<id>.ts` with `id`, `name`, `width`, `height`, `layers` and `fields`. The renderer draws layers in order. Supported layer types are:

- `rect`: a filled rectangle (defaults to the full canvas).
- `gradient`: a linear gradient between two colors.
- `photo`: a clipped photo slot with position, dimensions, optional radius, `cover`/`contain` fit and an ordered filter list.
- `text`: text that can use `{fieldId}` placeholders, with font, size, weight, color, alignment, letter spacing, line height, position, max width and auto-shrink.
- `overlay`: full-canvas deterministic grain and/or vignette.

Filters are pure `ImageData` transforms. `duotone` takes `shadow` and `highlight` colors, `grain` takes an amount, and `contrast` and `vignette` take amounts. Fields have an `id`, user-facing `label`, and `defaultValue`. Set `type: 'color'` to render a color input.

## How to add a template

1. Create `src/templates/<your-id>.ts` and export a `Template` object.
2. Add its import and object to `src/templates/index.ts`.
3. Add text placeholders only for field IDs declared on that template.

The editor discovers controls and renders thumbnails from the registry. No renderer changes are needed for a new template that uses the documented layer and filter types.

## Brand assets

The outlined dark and light lockups are `logo-wordmark-dark.svg` and `logo-wordmark-light.svg` in `public/brand`. `logo-mark.svg` contains the record-letter p mark, and `favicon.svg` is its simplified small-size version. App icons are `apple-touch-icon.png`, `icon-192.png`, and `icon-512.png`. Social previews use `og-image.png`.

Dark and light PNG previews of the lockup and mark at 16, 32, and 128 pixels are in `public/brand/previews`. The original gallery motifs and SVG textures are in `public/brand/gallery-motifs.svg` and the `gallery-*.svg` files. Regenerate the outlined logo, icons, OG image, and previews with `npm run build:brand`. The lockup paths are generated from Inter SemiBold 600 using the locally bundled `@fontsource/inter` font and `opentype.js`, so the SVGs need no font at runtime.

## Fonts, photos, and license

Inter, Playfair Display, and Cinzel are bundled from `@fontsource` packages and loaded locally. Inter remains the canvas and controls font. The renderer waits for template fonts before drawing. Uploaded images are checked, downscaled to a 4000-pixel maximum long side, and held in browser memory. The source object URL is revoked after decoding, and download URLs are revoked after the file is saved.

MIT. Pressed is a fan-made tool. Not affiliated with any artist, label or studio.
