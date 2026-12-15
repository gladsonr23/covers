import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/400-italic.css';
import '@fontsource/playfair-display/600.css';
import '@fontsource/cinzel/400.css';
import '@fontsource/cinzel/500.css';
import '@fontsource/cinzel/600.css';
import './style.css';
import { templates, getTemplate } from './templates';
import { renderTemplate, loadTemplateFonts, type PhotoInput } from './engine/render';
import type { PhotoTransform, Template } from './types';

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

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
const motif = (id: string, className = 'motif', viewBox = '0 0 100 100') => `<svg class="${className}" viewBox="${viewBox}" aria-hidden="true" focusable="false"><use href="/brand/gallery-motifs.svg#${id}"></use></svg>`;
const footerMarkup = () => `<footer class="gallery-footer"><svg class="footer-divider" viewBox="0 0 300 42" aria-hidden="true"><use href="/brand/gallery-motifs.svg#filigree-divider"></use></svg><div class="footer-copy"><span>Pressed is a fan-made tool. Not affiliated with any artist, label or studio.</span><span>© ${new Date().getFullYear()} Your Name</span></div></footer>`;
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
    <div class="sunburst-field" aria-hidden="true">${motif('sunburst', 'sunburst-art')}</div>
    <header class="topbar gallery-banner"><svg class="banner-corner banner-corner-left" viewBox="0 0 100 100" aria-hidden="true"><use href="/brand/gallery-motifs.svg#corner-bracket"></use></svg><a class="brand" href="#" aria-label="Pressed home"><img class="brand-lockup" src="/brand/logo-wordmark-dark.svg" alt="Pressed"></a><span class="local-note"><span class="status-dot"></span> Your photos stay on this device</span><svg class="banner-corner banner-corner-right" viewBox="0 0 100 100" aria-hidden="true"><use href="/brand/gallery-motifs.svg#corner-bracket"></use></svg></header>
    <div class="marquee-ribbon" aria-label="Press your own. Make it loud. Make it yours."><div class="marquee-track" aria-hidden="true">${Array.from({ length: 3 }, () => `<span>PRESS YOUR OWN <b>✦</b> MAKE IT LOUD <b>✦</b> MAKE IT YOURS <b>✦</b></span>`).join('')}</div></div>
    <main class="home"><section class="hero-gallery">${motif('crown', 'hero-crown')}
      <div class="hero-laurels" aria-hidden="true">${motif('laurel-branch', 'laurel-left')}${motif('laurel-branch', 'laurel-right')}</div>
      <p class="eyebrow hero-kicker">A LITTLE CREATIVE SPACE</p><h1 class="hero-title"><span>Make a cover.</span><em>Make it yours.</em></h1><p class="intro-copy">Make cover art in your browser, with your photos and your point of view.</p><a class="hero-cta" href="#template-gallery">${motif('wax-seal', 'cta-seal')}<span>Choose your canvas</span>${motif('eight-point-star', 'cta-star')}</a>
    </section>
    <div class="section-heading" id="template-gallery"><div><div class="section-ornament">${motif('eight-point-star', 'heading-star')}<span class="eyebrow">THE COLLECTION</span>${motif('eight-point-star', 'heading-star')}</div><h2>Pick a canvas</h2></div><span class="template-count">${templates.length} templates</span></div>
    <div class="template-grid">${templates.map(t => `<button class="template-card" data-template="${t.id}" aria-label="Create with ${escapeHtml(t.name)}"><span class="thumb-wrap"><span class="thumb-mat"><canvas data-thumb="${t.id}" aria-hidden="true"></canvas><span class="card-arrow" aria-hidden="true">↗</span></span>${motif('corner-bracket', 'frame-corner frame-corner-tl')}${motif('corner-bracket', 'frame-corner frame-corner-tr')}${motif('corner-bracket', 'frame-corner frame-corner-bl')}${motif('corner-bracket', 'frame-corner frame-corner-br')}</span><span class="card-meta">${motif('fleur-de-lis', 'plaque-flourish plaque-flourish-left')}<span class="plaque-copy"><span class="card-title">${escapeHtml(t.name)}</span><span class="card-sub">3000 × 3000 · Square</span></span>${motif('fleur-de-lis', 'plaque-flourish plaque-flourish-right')}</span></button>`).join('')}</div>
    </main>${footerMarkup()}</div>`;
  const demo = sample();
  for (const t of templates) void loadTemplateFonts(t).then(() => {
    const canvas = app.querySelector<HTMLCanvasElement>(`[data-thumb="${t.id}"]`);
    if (!canvas) return;
    canvas.width = 480; canvas.height = 480;
    const neutralPreview: Record<string, string> = { title: 'YOUR TITLE', subtitle: 'a collection of little moments' };
    renderTemplate(t, Object.fromEntries(t.fields.map(f => [f.id, neutralPreview[f.id] ?? f.defaultValue])), demo, canvas.getContext('2d')!, .16);
  }).catch(error => {
    console.error(`Pressed could not load fonts for the ${t.name} thumbnail.`, error);
  });
  app.querySelectorAll<HTMLButtonElement>('[data-template]').forEach(button => button.addEventListener('click', () => openEditor(button.dataset.template!)));
}

function openEditor(id: string) {
  active = getTemplate(id) ?? templates[0]!;
  values = Object.fromEntries(active.fields.map(f => [f.id, f.defaultValue]));
  photoTransform = { zoom: 1, x: 0, y: 0 }; photo = sample();
  renderEditor();
}

function renderEditor() {
  if (!active) return;
  const t = active;
  const hasGrain = t.layers.some(layer => layer.type === 'overlay' && Boolean(layer.noise));
  app.innerHTML = `<div class="gallery-screen editor-screen"><header class="topbar gallery-banner editor-topbar"><svg class="banner-corner banner-corner-left" viewBox="0 0 100 100" aria-hidden="true"><use href="/brand/gallery-motifs.svg#corner-bracket"></use></svg><button class="back-button" id="back" aria-label="Back to templates">← <span>Templates</span></button><a class="brand editor-brand" href="#" aria-label="Pressed home"><img class="brand-mark" src="/brand/logo-mark.svg" alt=""></a><span class="local-note"><span class="status-dot"></span> Saved on your device</span><svg class="banner-corner banner-corner-right" viewBox="0 0 100 100" aria-hidden="true"><use href="/brand/gallery-motifs.svg#corner-bracket"></use></svg></header>
  <main class="editor"><section class="stage" aria-label="Cover preview"><div class="painting-frame">${motif('corner-bracket', 'painting-corner painting-corner-tl')}${motif('corner-bracket', 'painting-corner painting-corner-tr')}${motif('corner-bracket', 'painting-corner painting-corner-bl')}${motif('corner-bracket', 'painting-corner painting-corner-br')}<div class="canvas-shell" id="canvas-shell"><canvas id="preview" aria-label="Live cover preview"></canvas><div class="empty-hint" id="empty-hint" hidden>${motif('wax-seal', 'empty-seal')}<span>Drop a photo here<br>or choose one below</span></div></div></div><div class="preview-caption"><span><span class="preview-dot"></span> LIVE PREVIEW</span><span>Square · 3000 × 3000 px</span></div></section>
  <aside class="panel">${motif('corner-bracket', 'panel-corner panel-corner-tl')}${motif('corner-bracket', 'panel-corner panel-corner-tr')}${motif('corner-bracket', 'panel-corner panel-corner-bl')}${motif('corner-bracket', 'panel-corner panel-corner-br')}<div class="panel-head"><div class="panel-crown">${motif('crown', 'panel-crown-icon')}<p class="eyebrow">YOUR CANVAS</p>${motif('crown', 'panel-crown-icon')}</div><h1>${escapeHtml(t.name)}</h1><p>Make it feel like yours.</p></div>
  <div class="control-section photo-control"><div class="control-label-row"><span class="control-heading">${motif('eight-point-star', 'control-star')}<label for="photo-file">Your photo</label></span><span class="micro-note" id="photo-state">Sample preview</span></div><input class="visually-hidden" type="file" id="photo-file" accept="image/*" capture="environment"><label class="upload-zone" id="upload-zone" for="photo-file"><span class="upload-icon">↑</span><span><strong>Choose a photo</strong><small>or drop one here · JPG, PNG, WebP</small></span><span class="upload-arrow">↗</span>${motif('scroll-corner', 'upload-flourish')}</label>
  <div class="zoom-row"><span class="control-heading">${motif('eight-point-star', 'control-star')}<label for="zoom">Photo zoom</label></span><button class="text-button" id="reset-photo" type="button">Reset</button></div><input id="zoom" class="range" type="range" min="1" max="3" step="0.01" value="1" aria-label="Photo zoom"><p class="helper-text">Drag the preview to reposition</p></div>
  <div class="field-list">${t.fields.map(field => field.type === 'color' ? `<div class="field-row color-field"><label for="field-${field.id}">${escapeHtml(field.label)}</label><input id="field-${field.id}" data-field="${field.id}" type="color" value="${escapeHtml(values[field.id] ?? field.defaultValue)}" aria-label="${escapeHtml(field.label)}"></div>` : `<div class="field-row"><label for="field-${field.id}">${escapeHtml(field.label)}</label><input id="field-${field.id}" data-field="${field.id}" type="text" maxlength="100" value="${escapeHtml(values[field.id] ?? field.defaultValue)}"></div>`).join('')}</div>
  ${hasGrain ? `<div class="control-section filter-control"><div class="control-label-row"><span class="control-heading">${motif('eight-point-star', 'control-star')}<label for="grain">Film grain</label></span><span class="micro-note" id="grain-value">12%</span></div><input id="grain" class="range" type="range" min="0" max="35" value="12" aria-label="Film grain strength"></div>` : ''}
  <button class="download-button" id="download">${motif('wax-seal', 'download-seal')}<span>Download PNG</span><span class="download-icon">↓</span></button><p class="privacy-note"><span>◉</span> Made in your browser. Nothing is uploaded.</p><div class="error-message" id="error" role="alert" hidden></div></aside></main>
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
      const renderTemplateCopy = makeTemplate(active, Number((app.querySelector<HTMLInputElement>('#grain')?.value ?? 12)) / 100);
      renderTemplate(renderTemplateCopy, values, photo ? { ...photo, transform: photoTransform } : null, context, scale);
    } catch (error) {
      console.error('Pressed preview render failed.', error);
      showError(error instanceof Error ? error.message : 'The preview could not be rendered.');
    }
  };
  const scheduleRender = () => { cancelAnimationFrame(previewFrame); previewFrame = requestAnimationFrame(render); };
  void loadTemplateFonts(t).then(scheduleRender).catch(error => {
    console.error(`Pressed could not load fonts for the ${t.name} editor.`, error);
    showError('The text fonts could not be loaded. Check the local font files and try again.');
  });
  const resize = new ResizeObserver(scheduleRender); resize.observe(shell);
  const onResize = () => scheduleRender();
  app.querySelector('#back')!.addEventListener('click', () => { resize.disconnect(); window.removeEventListener('resize', onResize); cleanupPhoto(); renderHome(); });
  app.querySelectorAll<HTMLInputElement>('[data-field]').forEach(input => input.addEventListener('input', () => {
    values[input.dataset.field!] = input.value; scheduleRender();
  }));
  app.querySelector<HTMLInputElement>('#zoom')!.addEventListener('input', event => { photoTransform.zoom = Number((event.currentTarget as HTMLInputElement).value); scheduleRender(); });
  app.querySelector('#reset-photo')!.addEventListener('click', () => { photoTransform = { zoom: 1, x: 0, y: 0 }; app.querySelector<HTMLInputElement>('#zoom')!.value = '1'; scheduleRender(); });
  app.querySelector<HTMLInputElement>('#grain')?.addEventListener('input', event => { const input = event.currentTarget as HTMLInputElement; app.querySelector('#grain-value')!.textContent = `${input.value}%`; scheduleRender(); });
  const file = app.querySelector<HTMLInputElement>('#photo-file')!;
  file.addEventListener('change', () => { const chosen = file.files?.[0]; if (chosen) void usePhoto(chosen, scheduleRender); file.value = ''; });
  shell.addEventListener('pointerdown', event => {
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
      await loadTemplateFonts(active);
      const output = document.createElement('canvas'); output.width = active.width; output.height = active.height;
      const outputContext = output.getContext('2d');
      if (!outputContext) throw new Error('The export canvas is unavailable.');
      renderTemplate(makeTemplate(active, Number(app.querySelector<HTMLInputElement>('#grain')?.value ?? 12) / 100), values, photo ? { ...photo, transform: photoTransform } : null, outputContext, 1);
      const blob = await new Promise<Blob>((resolve, reject) => output.toBlob(result => result ? resolve(result) : reject(new Error('PNG export could not be created.')), 'image/png'));
      const url = URL.createObjectURL(blob), a = document.createElement('a'), now = new Date();
      const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      a.href = url; a.download = `pressed-${active.id}-${date}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { console.error('Pressed PNG export failed.', error); showError(error instanceof Error ? error.message : 'Could not export this cover.'); }
    finally { busy = false; button.disabled = false; button.querySelector('span')!.textContent = 'Download PNG'; }
  });
  window.addEventListener('resize', onResize, { passive: true });
}

function makeTemplate(template: Template, _grain: number): Template {
  const copy = structuredClone(template) as Template;
  const shadow = values.shadow ?? '#fa4f88', highlight = values.highlight ?? '#365de7';
  for (const layer of copy.layers) if (layer.type === 'photo') for (const filter of layer.filters ?? []) {
    if (filter.type === 'duotone') { filter.shadow = shadow; filter.highlight = highlight; }
  }
  const overlay = copy.layers.find(l => l.type === 'overlay');
  if (overlay?.type === 'overlay') overlay.noise = _grain;
  return copy;
}

async function usePhoto(file: File, redraw: () => void) {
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
    app.querySelector('#photo-state')!.textContent = file.name.length > 22 ? `${file.name.slice(0, 19)}…` : file.name;
    app.querySelector<HTMLElement>('#empty-hint')!.hidden = true; app.querySelector<HTMLElement>('#error')!.hidden = true;
    const range = app.querySelector<HTMLInputElement>('#zoom'); if (range) range.value = '1'; redraw();
  } catch (error) { console.error('Pressed could not process the selected photo.', error); showError(error instanceof Error ? error.message : 'Could not load this image.'); }
}
function cleanupPhoto() { if (photoUrl) URL.revokeObjectURL(photoUrl); photoUrl = null; }
function showError(message: string) { const el = app.querySelector<HTMLElement>('#error'); if (el) { el.innerHTML = `${motif('wax-seal', 'error-seal')}<span>${escapeHtml(message)}</span>`; el.hidden = false; } }

window.addEventListener('beforeunload', cleanupPhoto);
renderHome();
