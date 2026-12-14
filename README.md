# Covers

Covers is a template-based square image maker that runs entirely in your browser. Photos are opened and processed locally; nothing is uploaded and there are no accounts or backend. Exports are 3000 × 3000 PNG files.

## Run it

```sh
npm install
npm run dev
```

Run the unit tests with `npm test` and create a production build with `npm run build`.

## Template format

Each template is a typed TypeScript object in `src/templates/<id>.ts` with `id`, `name`, `width`, `height`, `layers` and `fields`. The renderer draws layers in order. Supported layer types are:

- `rect`: a filled rectangle (defaults to the full canvas).
- `gradient`: a linear gradient between two colors.
- `photo`: a clipped photo slot with position, dimensions, optional radius, `cover`/`contain` fit and an ordered filter list.
- `text`: text that can use `{fieldId}` placeholders, with font, size, weight, color, alignment, letter spacing, line height, position, max width and auto-shrink.
- `overlay`: full-canvas deterministic grain and/or vignette.

Filters are pure `ImageData` transforms: `duotone` takes `shadow` and `highlight` colors, `grain` takes an amount, and `contrast` and `vignette` take amounts. Fields have an `id`, user-facing `label`, and `defaultValue`; `type: 'color'` renders a color input.

## Add a template

1. Create `src/templates/<your-id>.ts` and export a `Template` object.
2. Add its import and object to `src/templates/index.ts`.
3. Add text placeholders only for field IDs declared on that template.

The editor discovers controls and renders thumbnails from the registry. No renderer changes are needed for a new template that uses the documented layer and filter types.

## Fonts and images

Inter is bundled from `@fontsource/inter` and loaded locally. The renderer waits for template fonts before drawing. Uploaded images are checked, downscaled to a 4000-pixel maximum long side, and held in browser memory. The source object URL is revoked after decoding, and download URLs are revoked after the file is saved.

## License

MIT. Fan-made tool. Not affiliated with any artist, label or studio.
