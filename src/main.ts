import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/bangers/400.css';
import '@fontsource/anton/400.css';
import '@fontsource/comic-neue/400.css';
import '@fontsource/comic-neue/700.css';
import './style.css';
import { templates, getTemplate } from './templates';
import { renderTemplate, loadTemplateResources, type PhotoInput } from './engine/render';
import type { ImageLayer, PhotoTransform, Template } from './types';

interface StickerDefinition { id: string; name: string; category: string; src: string; width: number; height: number; }
interface PlacedSticker extends StickerDefinition { instanceId: string; sourceWidth: number; sourceHeight: number; x: number; y: number; w: number; h: number; rotation: number; }

const app = document.querySelector<HTMLDivElement>('#app')!;
let active: Template | null = null;
let photo: PhotoInput | null = null;
let photoUrl: string | null = null;
let photoTransform: PhotoTransform = { zoom: 1, x: 0, y: 0 };
let values: Record<string, string> = {};
let busy = false;
let dragStart: { x: number; y: number; originX: number; originY: number } | null = null;
const activePointers = new Map<number, { x: number; y: number }>();
let pinchStart: { distance: number; zoom: number } | null = null;
let previewFrame = 0;
let photoUploaded = false;
let backgroundRemovalBusy = false;
let backgroundRemoved = false;
let stickerCatalog: StickerDefinition[] | null = null;
let stickerCatalogPromise: Promise<StickerDefinition[]> | null = null;
let placedStickers: PlacedSticker[] = [];
let selectedStickerInstanceId: string | null = null;
let nextStickerInstanceId = 1;

async function loadStickerCatalog(): Promise<StickerDefinition[]> {
  if (stickerCatalog) return stickerCatalog;
  if (!stickerCatalogPromise) {
    stickerCatalogPromise = fetch('/stickers/mbdtf/manifest.json').then(async response => {
      if (!response.ok) throw new Error(`Sticker library could not be loaded (${response.status}).`);
      const result: unknown = await response.json();
      if (!Array.isArray(result) || result.some(item => !item || typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.src !== 'string' || !Number.isFinite(item.width) || !Number.isFinite(item.height))) {
        throw new Error('Sticker library data is invalid.');
      }
      stickerCatalog = result as StickerDefinition[];
      return stickerCatalog;
    }).catch(error => {
      stickerCatalogPromise = null;
      throw error;
    });
  }
  return stickerCatalogPromise;
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
const adjustmentText = (value: string, unit = '') => unit === '%' ? `${value}%` : unit ? `${value} ${unit}` : value;
const printDefs = `<svg class="comic-defs" aria-hidden="true" focusable="false"><defs><filter id="rough-ink" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="1" seed="11" result="roughness"/><feDisplacementMap in="SourceGraphic" in2="roughness" scale="2.5" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>`;
const footerMarkup = () => `<footer class="gallery-footer"><div class="footer-copy"><span>Pressed is a fan-made tool. Not affiliated with any artist, label or studio.</span><span>© ${new Date().getFullYear()} Maja P</span></div></footer>`;
const sample = (): PhotoInput => {
  const canvas = document.createElement('canvas'); canvas.width = 600; canvas.height = 760;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 600, 760); g.addColorStop(0, '#d7b39c'); g.addColorStop(.45, '#8e5e68'); g.addColorStop(1, '#242a46'); ctx.fillStyle = g; ctx.fillRect(0, 0, 600, 760);
  ctx.fillStyle = 'rgba(17,18,25,.34)'; ctx.beginPath(); ctx.ellipse(330, 280, 150, 205, -.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(244,198,166,.88)'; ctx.beginPath(); ctx.ellipse(310, 250, 95, 138, -.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#202332'; ctx.beginPath(); ctx.moveTo(100, 760); ctx.quadraticCurveTo(130, 460, 305, 420); ctx.quadraticCurveTo(510, 450, 560, 760); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.16)'; for (let i = 0; i < 32; i++) { ctx.beginPath(); ctx.arc((i * 137) % 600, (i * 211) % 760, (i % 3) + 1, 0, Math.PI * 2); ctx.fill(); }
  return { image: canvas, width: canvas.width, height: canvas.height, transform: { zoom: 1, x: 0, y: 0 } };
};

function renderHome() {
  active = null;
  app.innerHTML = `<div class="gallery-screen home-screen">
    ${printDefs}
    <header class="topbar gallery-banner"><a class="brand" href="#" aria-label="Pressed home"><img class="brand-lockup" src="/brand/logo-wordmark-light.svg" alt="Pressed"></a><span class="local-note"><span class="status-dot"></span> Local editing · online background removal</span></header>
    <div class="marquee-ribbon" aria-label="Press your own. Make it loud. Make it yours."><div class="marquee-track" aria-hidden="true">${Array.from({ length: 3 }, () => `<span>PRESS YOUR OWN <b>✦</b> MAKE IT LOUD <b>✦</b> MAKE IT YOURS <b>✦</b></span>`).join('')}</div></div>
    <main class="home"><section class="hero-gallery">
      <p class="eyebrow hero-kicker">A LITTLE CREATIVE SPACE</p>
      <div class="hero-comic-panel">
        <svg class="hero-burst-art" viewBox="0 0 900 600" aria-hidden="true" focusable="false"><defs><pattern id="hero-halftone" width="11" height="11" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="var(--pop-blue)"/></pattern></defs><polygon class="hero-burst-color" points="450,25 521,81 611,77 636,165 712,215 680,300 712,385 636,435 611,523 521,519 450,575 379,519 289,523 264,435 188,385 220,300 188,215 264,165 289,77 379,81"/><polygon class="hero-burst-shape" points="450,25 521,81 611,77 636,165 712,215 680,300 712,385 636,435 611,523 521,519 450,575 379,519 289,523 264,435 188,385 220,300 188,215 264,165 289,77 379,81"/><polygon class="hero-burst-dots" points="450,25 521,81 611,77 636,165 712,215 680,300 712,385 636,435 611,523 521,519 450,575 379,519 289,523 264,435 188,385 220,300 188,215 264,165 289,77 379,81" fill="url(#hero-halftone)"/></svg>
        <span class="hero-sticker sticker-new" aria-hidden="true">NEW!</span><span class="hero-sticker sticker-free" aria-hidden="true">FREE!</span>
        <h1 class="hero-title"><span class="lettering" data-copy="PRESS YOUR">PRESS YOUR</span><span class="lettering" data-copy="OWN!">OWN!</span></h1>
      </div>
      <p class="intro-copy">Make cover art in your browser, with your photos and your point of view.</p><a class="hero-cta" href="#template-gallery"><span>Choose your canvas</span><span class="cta-mark" aria-hidden="true">↘</span></a>
    </section>
    <div class="city-divider" aria-hidden="true"></div>
    <div class="section-heading" id="template-gallery"><div><div class="section-ornament"><span class="eyebrow">THE COLLECTION</span></div><h2>Pick a canvas</h2></div><span class="template-count">${templates.length} templates</span></div>
    <div class="template-grid">${templates.map((t, index) => `<button class="template-card" data-template="${t.id}" aria-label="Create with ${escapeHtml(t.name)}"><span class="thumb-wrap"><span class="thumb-mat"><canvas data-thumb="${t.id}" aria-hidden="true"></canvas><span class="card-arrow" aria-hidden="true">↗</span></span></span><span class="card-meta"><span class="panel-number" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span><span class="plaque-copy"><span class="card-title">${escapeHtml(t.name)}</span><span class="card-sub">3000 × 3000 · Square</span></span><span class="panel-stamp" aria-hidden="true">✦</span></span></button>`).join('')}</div>
    </main>${footerMarkup()}</div>`;
  const demo = sample();
  for (const t of templates) void loadTemplateResources(t).then(() => {
    const canvas = app.querySelector<HTMLCanvasElement>(`[data-thumb="${t.id}"]`);
    if (!canvas) return;
    canvas.width = 480; canvas.height = 480;
    const neutralPreview: Record<string, string> = { title: 'YOUR TITLE', subtitle: 'a collection of little moments' };
    renderTemplate(t, Object.fromEntries(t.fields.map(f => [f.id, neutralPreview[f.id] ?? f.defaultValue])), demo, canvas.getContext('2d')!, .16);
  }).catch(error => {
    console.error(`Pressed could not load template resources for the ${t.name} thumbnail.`, error);
  });
  app.querySelectorAll<HTMLButtonElement>('[data-template]').forEach(button => button.addEventListener('click', () => openEditor(button.dataset.template!)));
}

function openEditor(id: string) {
  active = getTemplate(id) ?? templates[0]!;
  values = Object.fromEntries([
    ...active.fields.map(field => [field.id, field.defaultValue]),
    ...(active.adjustments ?? []).map(adjustment => [adjustment.id, String(adjustment.defaultValue)])
  ]);
  cleanupPhoto();
  photoTransform = { zoom: 1, x: 0, y: 0 }; photo = sample();
  photoUploaded = false; backgroundRemovalBusy = false; backgroundRemoved = false;
  placedStickers = []; selectedStickerInstanceId = null; nextStickerInstanceId = 1;
  renderEditor();
}

function renderEditor() {
  if (!active) return;
  const t = active;
  const adjustmentControls = (t.adjustments ?? []).map(adjustment => {
    const value = values[adjustment.id] ?? String(adjustment.defaultValue);
    return `<div class="control-section filter-control"><div class="control-label-row"><span class="control-heading"><label for="${escapeHtml(adjustment.id)}">${escapeHtml(adjustment.label)}</label></span><span class="micro-note" id="${escapeHtml(adjustment.id)}-value">${adjustmentText(escapeHtml(value), adjustment.unit)}</span></div><input id="${escapeHtml(adjustment.id)}" data-adjustment="${escapeHtml(adjustment.id)}" class="range" type="range" min="${adjustment.min}" max="${adjustment.max}" step="${adjustment.step}" value="${escapeHtml(value)}" aria-label="${escapeHtml(adjustment.label)}"></div>`;
  }).join('');
  app.innerHTML = `<div class="gallery-screen editor-screen">${printDefs}<header class="topbar gallery-banner editor-topbar"><button class="back-button" id="back" aria-label="Back to templates">← <span>Templates</span></button><a class="brand editor-brand" href="#" aria-label="Pressed home"><img class="brand-mark" src="/brand/logo-mark.svg" alt=""></a><span class="local-note"><span class="status-dot"></span> Local editing · online removal</span></header>
  <main class="editor"><section class="stage" aria-label="Cover preview"><div class="painting-frame"><div class="canvas-shell" id="canvas-shell"><canvas id="preview" aria-label="Live cover preview"></canvas><div class="sticker-selection-outline" id="sticker-selection-outline" hidden aria-hidden="true"></div><div class="empty-hint" id="empty-hint" hidden><span class="empty-burst" aria-hidden="true">✦</span><span>Drop a photo here<br>or choose one below</span></div></div></div><div class="preview-caption"><span><span class="preview-dot"></span> LIVE PREVIEW</span><span>Square · 3000 × 3000 px</span></div></section>
  <aside class="panel"><div class="panel-head"><p class="eyebrow">YOUR CANVAS</p><h1>${escapeHtml(t.name)}</h1><p>Make it feel like yours.</p></div>
  <div class="control-section photo-control"><div class="control-label-row"><span class="control-heading"><label for="photo-file">Your photo</label></span><span class="micro-note" id="photo-state" aria-live="polite">Sample preview</span></div><input class="visually-hidden" type="file" id="photo-file" accept="image/*" capture="environment"><label class="upload-zone" id="upload-zone" for="photo-file"><span class="upload-icon" aria-hidden="true">↑</span><span><strong>Choose a photo</strong><small>or drop one here · JPG, PNG, WebP</small></span><span class="upload-arrow" aria-hidden="true">↗</span></label>
  <button class="text-button remove-bg-button" id="remove-background" type="button" disabled>Remove background</button><p class="helper-text remove-bg-note">Sends this photo to Bria and uses your API credits.</p>
  <div class="zoom-row"><span class="control-heading"><label for="zoom">Photo zoom</label></span><button class="text-button" id="reset-photo" type="button">Reset</button></div><input id="zoom" class="range" type="range" min="1" max="3" step="0.01" value="1" aria-label="Photo zoom"><p class="helper-text">Drag the preview to reposition</p></div>
  <div class="field-list">${t.fields.map(field => field.type === 'color' ? `<div class="field-row color-field"><label for="field-${field.id}">${escapeHtml(field.label)}</label><input id="field-${field.id}" data-field="${field.id}" type="color" value="${escapeHtml(values[field.id] ?? field.defaultValue)}" aria-label="${escapeHtml(field.label)}"></div>` : `<div class="field-row"><label for="field-${field.id}">${escapeHtml(field.label)}</label><input id="field-${field.id}" data-field="${field.id}" type="text" maxlength="100" value="${escapeHtml(values[field.id] ?? field.defaultValue)}"></div>`).join('')}</div>
  ${adjustmentControls}
  <details class="control-section sticker-section" id="sticker-section" open><summary class="sticker-summary"><span class="sticker-heading">STICKERS <span class="sticker-star" aria-hidden="true">✦</span></span><span class="micro-note" id="sticker-count" aria-live="polite">Loading library…</span></summary><p class="helper-text sticker-intro">Pick a doodle to add it to your cover. Drag it on the canvas to place it.</p><label class="sticker-search-label" for="sticker-search">Find a sticker</label><input id="sticker-search" class="sticker-search" type="search" placeholder="Search 64 stickers" autocomplete="off"><div class="sticker-categories" role="group" aria-label="Filter sticker category">${['All', 'Lettering', 'Illustration', 'Accent'].map((category, index) => `<button type="button" class="sticker-category${index === 0 ? ' is-active' : ''}" data-sticker-category="${category}" aria-pressed="${index === 0}">${category}</button>`).join('')}</div><div class="sticker-grid" id="sticker-grid" aria-label="Sticker library" aria-live="polite"><p class="sticker-library-message">Loading stickers…</p></div><div class="sticker-editing" id="sticker-editing" hidden><div class="sticker-editing-title"><strong id="selected-sticker-name">Selected sticker</strong><button class="sticker-remove" id="remove-selected-sticker" type="button">Remove</button></div><div class="sticker-adjustment"><div class="control-label-row"><label for="sticker-size">Sticker size</label><span class="micro-note" id="sticker-size-value">—</span></div><input id="sticker-size" class="range" type="range" min="100" max="1500" step="10" value="700" aria-label="Sticker size"></div><div class="sticker-adjustment"><div class="control-label-row"><label for="sticker-rotation">Rotation</label><span class="micro-note" id="sticker-rotation-value">0°</span></div><input id="sticker-rotation" class="range" type="range" min="-180" max="180" step="1" value="0" aria-label="Sticker rotation"></div></div><div class="placed-stickers" id="placed-stickers"><p class="sticker-library-message">No stickers added yet.</p></div></details>
  <button class="download-button" id="download"><span data-copy="Download PNG">Download PNG</span><span class="download-icon">↓</span></button><div class="pow-feedback" id="pow" role="status" aria-live="polite" hidden><svg class="pow-burst-art" viewBox="0 0 180 130" aria-hidden="true"><polygon points="90,3 108,29 140,12 140,43 175,47 153,69 177,94 143,94 135,126 108,103 83,128 70,99 37,115 45,83 8,72 39,57 20,27 57,35 68,6" fill="var(--mustard)" stroke="var(--ink)" stroke-width="7"/></svg><span>POW!</span></div><p class="privacy-note"><span>◉</span> Photos stay local unless you remove a background. Removal is sent to Bria.</p><div class="error-message" id="error" role="alert" hidden></div></aside></main>
  ${footerMarkup()}</div>`;
  const canvas = app.querySelector<HTMLCanvasElement>('#preview')!;
  const shell = app.querySelector<HTMLElement>('#canvas-shell')!;
  const render = () => {
    if (!active) return;
    try {
      const rect = shell.getBoundingClientRect(), size = Math.max(1, Math.floor(Math.min(rect.width, rect.height)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixels = Math.max(1, Math.round(size * dpr)); const scale = pixels / active.width;
      if (canvas.width !== pixels || canvas.height !== pixels) { canvas.width = pixels; canvas.height = pixels; canvas.style.width = `${size}px`; canvas.style.height = `${size}px`; }
      const context = canvas.getContext('2d');
      if (!context) throw new Error('The preview canvas is unavailable.');
      const renderTemplateCopy = makeTemplate(active, values, placedStickers);
      renderTemplate(renderTemplateCopy, values, photo ? { ...photo, transform: photoTransform } : null, context, scale);
      updateStickerOutline();
    } catch (error) {
      console.error('Pressed preview render failed.', error);
      showError(error instanceof Error ? error.message : 'The preview could not be rendered.');
    }
  };
  const scheduleRender = () => { cancelAnimationFrame(previewFrame); previewFrame = requestAnimationFrame(render); };
  let stickerCategory = 'All';
  const stickerGrid = app.querySelector<HTMLElement>('#sticker-grid')!;
  const stickerCount = app.querySelector<HTMLElement>('#sticker-count')!;
  const placedStickerList = app.querySelector<HTMLElement>('#placed-stickers')!;
  const stickerEditing = app.querySelector<HTMLElement>('#sticker-editing')!;
  const stickerOutline = app.querySelector<HTMLElement>('#sticker-selection-outline')!;

  const updateStickerOutline = () => {
    const selected = placedStickers.find(sticker => sticker.instanceId === selectedStickerInstanceId);
    const canvasRect = canvas.getBoundingClientRect(), shellRect = shell.getBoundingClientRect();
    if (!selected || !canvasRect.width || !canvasRect.height) { stickerOutline.hidden = true; return; }
    stickerOutline.hidden = false;
    stickerOutline.style.left = `${canvasRect.left - shellRect.left + selected.x / t.width * canvasRect.width}px`;
    stickerOutline.style.top = `${canvasRect.top - shellRect.top + selected.y / t.height * canvasRect.height}px`;
    stickerOutline.style.width = `${selected.w / t.width * canvasRect.width}px`;
    stickerOutline.style.height = `${selected.h / t.height * canvasRect.height}px`;
    stickerOutline.style.transform = `rotate(${selected.rotation}deg)`;
  };

  const updateStickerSelection = () => {
    const selected = placedStickers.find(sticker => sticker.instanceId === selectedStickerInstanceId);
    stickerEditing.hidden = !selected;
    if (selected) {
      app.querySelector<HTMLElement>('#selected-sticker-name')!.textContent = selected.name;
      const size = Math.round(Math.max(selected.w, selected.h));
      app.querySelector<HTMLInputElement>('#sticker-size')!.value = String(size);
      app.querySelector<HTMLElement>('#sticker-size-value')!.textContent = `${size} px`;
      app.querySelector<HTMLInputElement>('#sticker-rotation')!.value = String(selected.rotation);
      app.querySelector<HTMLElement>('#sticker-rotation-value')!.textContent = `${selected.rotation}°`;
    }
    placedStickerList.querySelectorAll<HTMLButtonElement>('[data-select-placed]').forEach(button => {
      const isSelected = button.dataset.selectPlaced === selectedStickerInstanceId;
      button.setAttribute('aria-pressed', String(isSelected));
      button.classList.toggle('is-selected', isSelected);
    });
    updateStickerOutline();
  };

  const updatePlacedStickerList = () => {
    placedStickerList.innerHTML = `<div class="placed-stickers-heading"><span>ON YOUR COVER</span><span>${placedStickers.length}</span></div>${placedStickers.length ? `<div class="placed-sticker-list">${placedStickers.map((sticker, index) => `<div class="placed-sticker-row"><button type="button" class="placed-sticker-select${sticker.instanceId === selectedStickerInstanceId ? ' is-selected' : ''}" data-select-placed="${escapeHtml(sticker.instanceId)}" aria-pressed="${sticker.instanceId === selectedStickerInstanceId}" aria-label="Select ${escapeHtml(sticker.name)} sticker ${index + 1}"><span class="placed-sticker-number">${String(index + 1).padStart(2, '0')}</span><span>${escapeHtml(sticker.name)}</span></button><button type="button" class="placed-sticker-delete" data-remove-placed="${escapeHtml(sticker.instanceId)}" aria-label="Remove ${escapeHtml(sticker.name)} sticker">×</button></div>`).join('')}</div>` : '<p class="sticker-library-message">No stickers on the cover yet.</p>'}`;
    updateStickerSelection();
  };

  const renderStickerLibrary = () => {
    if (!stickerCatalog) return;
    const query = app.querySelector<HTMLInputElement>('#sticker-search')!.value.trim().toLocaleLowerCase();
    const filtered = stickerCatalog.filter(sticker => (stickerCategory === 'All' || sticker.category === stickerCategory) && (!query || `${sticker.name} ${sticker.category}`.toLocaleLowerCase().includes(query)));
    stickerCount.textContent = query || stickerCategory !== 'All' ? `${filtered.length} of ${stickerCatalog.length}` : `${stickerCatalog.length} designs`;
    stickerGrid.innerHTML = filtered.length ? filtered.map(sticker => `<button type="button" class="sticker-pick" data-add-sticker="${escapeHtml(sticker.id)}" aria-label="Add ${escapeHtml(sticker.name)} sticker"><span class="sticker-thumb"><img src="${escapeHtml(sticker.src)}" alt="" loading="lazy" decoding="async" width="${sticker.width}" height="${sticker.height}"></span><span class="sticker-pick-name">${escapeHtml(sticker.name)}</span></button>`).join('') : '<p class="sticker-library-message">No stickers match that search.</p>';
  };

  const addSticker = (definition: StickerDefinition) => {
    const maxDimension = definition.category === 'Lettering' ? 960 : definition.category === 'Illustration' ? 740 : 440;
    const fit = maxDimension / Math.max(definition.width, definition.height);
    const w = Math.round(definition.width * fit), h = Math.round(definition.height * fit);
    const offset = Math.min(placedStickers.length * 45, 180);
    const instanceId = `sticker-${nextStickerInstanceId++}`;
    placedStickers.push({
      ...definition,
      instanceId,
      sourceWidth: definition.width,
      sourceHeight: definition.height,
      x: Math.round((t.width - w) / 2 + offset),
      y: Math.round((t.height - h) / 2 + offset),
      w,
      h,
      rotation: 0
    });
    selectedStickerInstanceId = instanceId;
    updatePlacedStickerList();
    shell.classList.add('has-stickers');
    const updatedTemplate = makeTemplate(t, values, placedStickers);
    void loadTemplateResources(updatedTemplate).then(scheduleRender).catch(error => {
      console.error(`Pressed could not load the ${definition.name} sticker.`, error);
      showError(`The ${definition.name} sticker could not be loaded.`);
    });
  };

  const removeSticker = (instanceId: string) => {
    placedStickers = placedStickers.filter(sticker => sticker.instanceId !== instanceId);
    if (selectedStickerInstanceId === instanceId) selectedStickerInstanceId = placedStickers.at(-1)?.instanceId ?? null;
    updatePlacedStickerList();
    shell.classList.toggle('has-stickers', placedStickers.length > 0);
    scheduleRender();
    if (!placedStickers.length) app.querySelector<HTMLInputElement>('#sticker-search')!.focus();
  };

  const startStickerLibrary = async () => {
    stickerCount.textContent = 'Loading library…';
    stickerGrid.innerHTML = '<p class="sticker-library-message">Loading stickers…</p>';
    try {
      await loadStickerCatalog();
      renderStickerLibrary();
    } catch (error) {
      console.error('Pressed could not load the sticker library.', error);
      stickerCount.textContent = 'Unavailable';
      stickerGrid.innerHTML = '<div class="sticker-library-error"><p>Could not load the sticker library.</p><button type="button" class="text-button" id="retry-stickers">Try again</button></div>';
      app.querySelector<HTMLButtonElement>('#retry-stickers')!.addEventListener('click', () => { void startStickerLibrary(); });
    }
  };

  app.querySelector<HTMLInputElement>('#sticker-search')!.addEventListener('input', renderStickerLibrary);
  app.querySelectorAll<HTMLButtonElement>('[data-sticker-category]').forEach(button => button.addEventListener('click', () => {
    stickerCategory = button.dataset.stickerCategory ?? 'All';
    app.querySelectorAll<HTMLButtonElement>('[data-sticker-category]').forEach(categoryButton => {
      const isActive = categoryButton.dataset.stickerCategory === stickerCategory;
      categoryButton.classList.toggle('is-active', isActive);
      categoryButton.setAttribute('aria-pressed', String(isActive));
    });
    renderStickerLibrary();
  }));
  stickerGrid.addEventListener('click', event => {
    const target = event.target as HTMLElement;
    const retry = target.closest<HTMLButtonElement>('#retry-stickers');
    if (retry) { void startStickerLibrary(); return; }
    const button = target.closest<HTMLButtonElement>('[data-add-sticker]');
    const definition = stickerCatalog?.find(sticker => sticker.id === button?.dataset.addSticker);
    if (definition) addSticker(definition);
  });
  placedStickerList.addEventListener('click', event => {
    const target = event.target as HTMLElement;
    const remove = target.closest<HTMLButtonElement>('[data-remove-placed]');
    if (remove) { removeSticker(remove.dataset.removePlaced!); return; }
    const select = target.closest<HTMLButtonElement>('[data-select-placed]');
    if (select) { selectedStickerInstanceId = select.dataset.selectPlaced!; updateStickerSelection(); }
  });
  app.querySelector<HTMLButtonElement>('#remove-selected-sticker')!.addEventListener('click', () => {
    if (selectedStickerInstanceId) removeSticker(selectedStickerInstanceId);
  });
  app.querySelector<HTMLInputElement>('#sticker-size')!.addEventListener('input', event => {
    const selected = placedStickers.find(sticker => sticker.instanceId === selectedStickerInstanceId);
    if (!selected) return;
    const maxSide = Number((event.currentTarget as HTMLInputElement).value);
    const scale = maxSide / Math.max(selected.sourceWidth, selected.sourceHeight);
    selected.w = selected.sourceWidth * scale;
    selected.h = selected.sourceHeight * scale;
    app.querySelector<HTMLElement>('#sticker-size-value')!.textContent = `${maxSide} px`;
    updateStickerOutline(); scheduleRender();
  });
  app.querySelector<HTMLInputElement>('#sticker-rotation')!.addEventListener('input', event => {
    const selected = placedStickers.find(sticker => sticker.instanceId === selectedStickerInstanceId);
    if (!selected) return;
    selected.rotation = Number((event.currentTarget as HTMLInputElement).value);
    app.querySelector<HTMLElement>('#sticker-rotation-value')!.textContent = `${selected.rotation}°`;
    updateStickerOutline(); scheduleRender();
  });
  void startStickerLibrary();
  updatePlacedStickerList();
  void loadTemplateResources(t).then(scheduleRender).catch(error => {
    console.error(`Pressed could not load template resources for the ${t.name} editor.`, error);
    showError('Template artwork or fonts could not be loaded. Check the local files and try again.');
  });
  const resize = new ResizeObserver(scheduleRender); resize.observe(shell);
  const onResize = () => scheduleRender();
  app.querySelector('#back')!.addEventListener('click', () => { resize.disconnect(); window.removeEventListener('resize', onResize); cleanupPhoto(); renderHome(); });
  app.querySelectorAll<HTMLInputElement>('[data-field]').forEach(input => input.addEventListener('input', () => {
    values[input.dataset.field!] = input.value; scheduleRender();
  }));
  app.querySelector<HTMLInputElement>('#zoom')!.addEventListener('input', event => { photoTransform.zoom = Number((event.currentTarget as HTMLInputElement).value); scheduleRender(); });
  app.querySelector<HTMLButtonElement>('#remove-background')!.addEventListener('click', () => { void removeBackground(scheduleRender); });
  app.querySelector('#reset-photo')!.addEventListener('click', () => { photoTransform = { zoom: 1, x: 0, y: 0 }; app.querySelector<HTMLInputElement>('#zoom')!.value = '1'; scheduleRender(); });
  app.querySelectorAll<HTMLInputElement>('[data-adjustment]').forEach(input => input.addEventListener('input', () => {
    const id = input.dataset.adjustment!;
    const adjustment = t.adjustments?.find(item => item.id === id);
    values[id] = input.value;
    const output = app.querySelector<HTMLElement>(`#${id}-value`);
    if (output) output.textContent = adjustmentText(input.value, adjustment?.unit);
    scheduleRender();
  }));
  const file = app.querySelector<HTMLInputElement>('#photo-file')!;
  file.addEventListener('change', () => { const chosen = file.files?.[0]; if (chosen) void usePhoto(chosen, scheduleRender); file.value = ''; });
  let stickerDragStart: { pointerId: number; clientX: number; clientY: number; originX: number; originY: number; instanceId: string } | null = null;
  const canvasPoint = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    return { x: (clientX - rect.left) / Math.max(rect.width, 1) * t.width, y: (clientY - rect.top) / Math.max(rect.height, 1) * t.height };
  };
  const hitSticker = (point: { x: number; y: number }) => [...placedStickers].reverse().find(sticker => {
    const radians = -sticker.rotation * Math.PI / 180;
    const dx = point.x - (sticker.x + sticker.w / 2), dy = point.y - (sticker.y + sticker.h / 2);
    const x = dx * Math.cos(radians) - dy * Math.sin(radians) + sticker.w / 2;
    const y = dx * Math.sin(radians) + dy * Math.cos(radians) + sticker.h / 2;
    return x >= 0 && x <= sticker.w && y >= 0 && y <= sticker.h;
  });
  shell.addEventListener('pointerdown', event => {
    const sticker = hitSticker(canvasPoint(event.clientX, event.clientY));
    if (sticker) {
      selectedStickerInstanceId = sticker.instanceId;
      updateStickerSelection();
      stickerDragStart = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, originX: sticker.x, originY: sticker.y, instanceId: sticker.instanceId };
      shell.setPointerCapture(event.pointerId);
      shell.classList.add('is-sticker-dragging');
      event.preventDefault();
      return;
    }
    if (!photo || (event.target as HTMLElement).closest('#empty-hint')) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    shell.setPointerCapture(event.pointerId);
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      pinchStart = { distance: Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y), zoom: photoTransform.zoom };
      dragStart = null;
    } else dragStart = { x: event.clientX, y: event.clientY, originX: photoTransform.x, originY: photoTransform.y };
  });
  shell.addEventListener('pointermove', event => {
    if (stickerDragStart?.pointerId === event.pointerId) {
      const selected = placedStickers.find(sticker => sticker.instanceId === stickerDragStart!.instanceId);
      const rect = canvas.getBoundingClientRect();
      if (selected) {
        selected.x = Math.max(0, Math.min(t.width - selected.w, stickerDragStart.originX + (event.clientX - stickerDragStart.clientX) / Math.max(rect.width, 1) * t.width));
        selected.y = Math.max(0, Math.min(t.height - selected.h, stickerDragStart.originY + (event.clientY - stickerDragStart.clientY) / Math.max(rect.height, 1) * t.height));
        updateStickerOutline();
        scheduleRender();
      }
      return;
    }
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinchStart && activePointers.size >= 2) {
      const pts = [...activePointers.values()], distance = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      photoTransform.zoom = Math.max(1, Math.min(3, pinchStart.zoom * distance / Math.max(1, pinchStart.distance)));
      app.querySelector<HTMLInputElement>('#zoom')!.value = String(photoTransform.zoom);
    } else if (dragStart) {
      const b = shell.getBoundingClientRect(); photoTransform.x = dragStart.originX + (event.clientX - dragStart.x) / b.width; photoTransform.y = dragStart.originY + (event.clientY - dragStart.y) / b.height;
    }
    scheduleRender();
  });
  const endPointer = (event: PointerEvent) => {
    if (stickerDragStart?.pointerId === event.pointerId) {
      stickerDragStart = null;
      shell.classList.remove('is-sticker-dragging');
    }
    activePointers.delete(event.pointerId);
    if (activePointers.size < 2) pinchStart = null;
    dragStart = null;
  };
  shell.addEventListener('pointerup', endPointer); shell.addEventListener('pointercancel', endPointer);
  shell.addEventListener('wheel', event => { if (!photo) return; event.preventDefault(); const zoom = app.querySelector<HTMLInputElement>('#zoom')!; const next = Math.max(1, Math.min(3, Number(zoom.value) + (event.deltaY < 0 ? .08 : -.08))); zoom.value = String(next); photoTransform.zoom = next; scheduleRender(); }, { passive: false });
  for (const type of ['dragenter', 'dragover']) shell.addEventListener(type, event => { event.preventDefault(); shell.classList.add('is-dragging'); });
  for (const type of ['dragleave', 'drop']) shell.addEventListener(type, event => { event.preventDefault(); shell.classList.remove('is-dragging'); });
  shell.addEventListener('drop', event => { const f = (event as DragEvent).dataTransfer?.files[0]; if (f) void usePhoto(f, scheduleRender); });
  app.querySelector('#upload-zone')!.addEventListener('dragover', event => event.preventDefault());
  app.querySelector('#download')!.addEventListener('click', async () => {
    if (busy || !active) return; busy = true;
    const button = app.querySelector<HTMLButtonElement>('#download')!; button.disabled = true; button.querySelector('span')!.textContent = 'Preparing your cover…';
    try {
      const exportTemplate = makeTemplate(active, values, placedStickers);
      await loadTemplateResources(exportTemplate);
      const output = document.createElement('canvas'); output.width = active.width; output.height = active.height;
      const outputContext = output.getContext('2d');
      if (!outputContext) throw new Error('The export canvas is unavailable.');
      renderTemplate(exportTemplate, values, photo ? { ...photo, transform: photoTransform } : null, outputContext, 1);
      const blob = await new Promise<Blob>((resolve, reject) => output.toBlob(result => result ? resolve(result) : reject(new Error('PNG export could not be created.')), 'image/png'));
      const url = URL.createObjectURL(blob), a = document.createElement('a'), now = new Date();
      const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      a.href = url; a.download = `pressed-${active.id}-${date}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      showPow();
    } catch (error) { console.error('Pressed PNG export failed.', error); showError(error instanceof Error ? error.message : 'Could not export this cover.'); }
    finally { busy = false; button.disabled = false; button.querySelector('span')!.textContent = 'Download PNG'; }
  });
  window.addEventListener('resize', onResize, { passive: true });
}

function makeTemplate(template: Template, inputValues: Record<string, string>, stickers: PlacedSticker[] = []): Template {
  const copy = structuredClone(template) as Template;
  const shadow = inputValues.shadow ?? '#fa4f88', highlight = inputValues.highlight ?? '#365de7';
  for (const layer of copy.layers) if (layer.type === 'photo') for (const filter of layer.filters ?? []) {
    if (filter.type === 'duotone') { filter.shadow = shadow; filter.highlight = highlight; }
  }
  for (const adjustment of copy.adjustments ?? []) {
    const amount = Number(inputValues[adjustment.id] ?? adjustment.defaultValue);
    if (!Number.isFinite(amount)) continue;
    if (adjustment.target.type === 'overlay') {
      const overlay = copy.layers.find(layer => layer.type === 'overlay');
      if (overlay?.type === 'overlay') overlay[adjustment.target.property] = amount * (adjustment.target.scale ?? 1);
    } else {
      for (const layer of copy.layers) if (layer.type === 'photo') {
        for (const filter of layer.filters ?? []) if (filter.type === adjustment.target.filter) filter.amount = amount;
      }
    }
  }
  const stickerLayers: ImageLayer[] = stickers.map(sticker => ({
    type: 'image', src: sticker.src, x: sticker.x, y: sticker.y, w: sticker.w, h: sticker.h, rotation: sticker.rotation
  }));
  copy.layers.push(...stickerLayers);
  return copy;
}

async function usePhoto(file: File, redraw: () => void) {
  if (backgroundRemovalBusy) { showError('Wait for background removal to finish before choosing another photo.'); return; }
  if (!file.type.startsWith('image/')) { showError('Choose an image file such as JPG, PNG or WebP.'); return; }
  try {
    const sourceUrl = URL.createObjectURL(file);
    const image = new Image(); image.decoding = 'async';
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('This image could not be opened.')); image.src = sourceUrl; });
    const ratio = Math.min(1, 4000 / Math.max(image.naturalWidth, image.naturalHeight));
    const downscaled = document.createElement('canvas'); downscaled.width = Math.max(1, Math.round(image.naturalWidth * ratio)); downscaled.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    downscaled.getContext('2d')!.drawImage(image, 0, 0, downscaled.width, downscaled.height);
    URL.revokeObjectURL(sourceUrl); cleanupPhoto();
    photo = { image: downscaled, width: downscaled.width, height: downscaled.height, transform: photoTransform = { zoom: 1, x: 0, y: 0 } };
    photoUploaded = true; backgroundRemoved = false;
    app.querySelector('#photo-state')!.textContent = file.name.length > 22 ? `${file.name.slice(0, 19)}…` : file.name;
    app.querySelector<HTMLElement>('#empty-hint')!.hidden = true; app.querySelector<HTMLElement>('#error')!.hidden = true;
    const removeButton = app.querySelector<HTMLButtonElement>('#remove-background');
    if (removeButton) { removeButton.disabled = backgroundRemovalBusy; removeButton.textContent = 'Remove background'; }
    const range = app.querySelector<HTMLInputElement>('#zoom'); if (range) range.value = '1'; redraw();
  } catch (error) { console.error('Pressed could not process the selected photo.', error); showError(error instanceof Error ? error.message : 'Could not load this image.'); }
}
async function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('This photo could not be prepared for background removal.')), type, quality));
}
async function compressedPhotoForBria(): Promise<Blob> {
  if (!(photo?.image instanceof HTMLCanvasElement)) throw new Error('Choose a photo before removing its background.');
  const source = photo.image;
  const maxBytes = 5_400_000;
  for (const quality of [.9, .82, .74, .66]) {
    const blob = await canvasToBlob(source, 'image/webp', quality);
    if (blob.size <= maxBytes) return blob;
    if (blob.type !== 'image/webp') break;
  }
  const scale = Math.min(1, 3000 / Math.max(source.width, source.height));
  const resized = document.createElement('canvas');
  resized.width = Math.max(1, Math.round(source.width * scale));
  resized.height = Math.max(1, Math.round(source.height * scale));
  resized.getContext('2d')!.drawImage(source, 0, 0, resized.width, resized.height);
  for (const quality of [.82, .7, .58]) {
    const blob = await canvasToBlob(resized, 'image/webp', quality);
    if (blob.size <= maxBytes) return blob;
    if (blob.type !== 'image/webp') break;
  }
  const png = await canvasToBlob(resized, 'image/png');
  if (png.size <= maxBytes) return png;
  throw new Error('This photo is too large for the background removal service. Choose a smaller photo.');
}
async function removeBackground(redraw: () => void) {
  if (!photoUploaded || !photo || backgroundRemovalBusy || backgroundRemoved) return;
  const sourcePhoto = photo;
  const button = app.querySelector<HTMLButtonElement>('#remove-background');
  const fileInput = app.querySelector<HTMLInputElement>('#photo-file');
  const error = app.querySelector<HTMLElement>('#error');
  if (!button) return;
  backgroundRemovalBusy = true;
  button.disabled = true; button.textContent = 'Removing background…';
  if (fileInput) fileInput.disabled = true;
  if (error) error.hidden = true;
  try {
    const blob = await compressedPhotoForBria();
    const extension = blob.type === 'image/png' ? 'png' : blob.type === 'image/jpeg' ? 'jpg' : 'webp';
    const form = new FormData(); form.append('image', blob, `pressed-photo.${extension}`);
    const response = await fetch('/api/remove-bg', { method: 'POST', body: form });
    if (!response.ok) {
      const body = await response.json().catch(() => ({})) as { error?: string };
      throw new Error(body.error ?? `Background removal failed (${response.status}).`);
    }
    const resultBlob = await response.blob();
    if (!resultBlob.type.startsWith('image/')) throw new Error('Bria returned an invalid image. Please try again.');
    const bitmap = await createImageBitmap(resultBlob);
    if (photo !== sourcePhoto) { bitmap.close(); return; }
    photo = { ...sourcePhoto, image: bitmap, width: bitmap.width, height: bitmap.height, transform: photoTransform };
    backgroundRemoved = true;
    app.querySelector('#photo-state')!.textContent = 'Background removed';
    button.textContent = 'Background removed ✓';
    app.querySelector<HTMLElement>('#error')!.hidden = true;
    redraw();
  } catch (error) {
    const message = error instanceof TypeError
      ? 'Could not reach the local Python service. Start it with python server/app.py.'
      : error instanceof Error ? error.message : 'Background removal failed. Please try again.';
    showError(message);
  } finally {
    backgroundRemovalBusy = false;
    if (fileInput) fileInput.disabled = false;
    if (!backgroundRemoved) { button.disabled = !photoUploaded; button.textContent = 'Remove background'; }
  }
}
function cleanupPhoto() {
  if (photo?.image && typeof ImageBitmap !== 'undefined' && photo.image instanceof ImageBitmap) photo.image.close();
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = null;
}
function showError(message: string) { const el = app.querySelector<HTMLElement>('#error'); if (el) { el.innerHTML = `<span class="error-mark" aria-hidden="true">!</span><span>${escapeHtml(message)}</span>`; el.hidden = false; } }
function showPow() {
  const burst = app.querySelector<HTMLElement>('#pow');
  if (!burst) return;
  burst.hidden = false;
  burst.classList.remove('is-visible');
  void burst.offsetWidth;
  burst.classList.add('is-visible');
  window.setTimeout(() => { burst.classList.remove('is-visible'); burst.hidden = true; }, 950);
}

window.addEventListener('beforeunload', cleanupPhoto);
renderHome();
