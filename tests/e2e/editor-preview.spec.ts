import { expect, test } from '@playwright/test';
import sharp from 'sharp';

test('editor preview renders its sample and uploaded photo, then exports template-only artwork', async ({ page }) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });

  await page.goto('/');
  await page.getByRole('button', { name: 'Create with Duotone' }).click();

  const preview = page.locator('#preview');
  await expect(preview).toBeVisible();
  await expect(page.locator('#empty-hint')).toBeHidden();

  const readPreview = () => preview.evaluate(canvasElement => {
    const canvas = canvasElement as HTMLCanvasElement;
    const context = canvas.getContext('2d');
    const bounds = canvas.getBoundingClientRect();
    if (!context || !canvas.width || !canvas.height || !bounds.width || !bounds.height) {
      return { width: canvas.width, height: canvas.height, cssWidth: bounds.width, cssHeight: bounds.height, pixelRatio: 0, nonBlack: 0 };
    }
    const points = [
      [Math.floor(canvas.width * 0.25), Math.floor(canvas.height * 0.25)],
      [Math.floor(canvas.width * 0.5), Math.floor(canvas.height * 0.5)],
      [Math.floor(canvas.width * 0.75), Math.floor(canvas.height * 0.75)]
    ];
    const nonBlack = points.filter(([x, y]) => {
      const pixel = context.getImageData(x!, y!, 1, 1).data;
      return pixel[0]! > 12 || pixel[1]! > 12 || pixel[2]! > 12;
    }).length;
    return { width: canvas.width, height: canvas.height, cssWidth: bounds.width, cssHeight: bounds.height, pixelRatio: Math.min(window.devicePixelRatio || 1, 2), nonBlack };
  });

  await expect.poll(async () => (await readPreview()).nonBlack, { message: 'default sample should paint visible pixels' }).toBeGreaterThan(0);
  const defaultMetrics = await readPreview();
  expect(defaultMetrics.width).toBeGreaterThan(0);
  expect(defaultMetrics.height).toBeGreaterThan(0);
  expect(defaultMetrics.cssWidth).toBeGreaterThan(0);
  expect(defaultMetrics.cssHeight).toBeGreaterThan(0);
  expect(Math.abs(defaultMetrics.width / defaultMetrics.cssWidth - defaultMetrics.pixelRatio)).toBeLessThan(0.02);

  const testImage = await sharp({
    create: { width: 24, height: 24, channels: 3, background: { r: 248, g: 248, b: 248 } }
  }).png().toBuffer();
  await page.locator('#photo-file').setInputFiles({ name: 'smoke-white.png', mimeType: 'image/png', buffer: testImage });
  await expect(page.locator('#photo-state')).toHaveText('smoke-white.png');
  await expect.poll(async () => (await readPreview()).nonBlack, { message: 'uploaded photo should paint visible pixels' }).toBeGreaterThan(0);

  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^pressed-duotone-\d{4}-\d{2}-\d{2}\.png$/);
  const outputPath = await download.path();
  expect(outputPath).toBeTruthy();
  const output = await sharp(outputPath!).raw().toBuffer({ resolveWithObject: true });
  expect(output.info.width).toBe(3000);
  expect(output.info.height).toBe(3000);
  const topLeft = output.data.subarray(0, output.info.channels);
  expect(topLeft[2]!).toBeGreaterThan(topLeft[0]!);
  const center = (Math.floor(output.info.height / 2) * output.info.width + Math.floor(output.info.width / 2)) * output.info.channels;
  expect(output.data[center + 2]!).toBeGreaterThan(output.data[center]! + 25);

  let removalRequests = 0;
  const cutoutPng = await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><circle cx="12" cy="12" r="9" fill="#e1342a"/></svg>')).png().toBuffer();
  await page.route('**/api/remove-bg', async route => {
    removalRequests++;
    expect(route.request().method()).toBe('POST');
    expect(route.request().headers()['content-type']).toContain('multipart/form-data');
    await route.fulfill({ status: 200, contentType: 'image/png', body: cutoutPng });
  });
  await page.locator('#remove-background').click();
  await expect(page.locator('#remove-background')).toHaveText('Background removed ✓');
  await expect(page.locator('#photo-state')).toHaveText('Background removed');
  expect(removalRequests).toBe(1);
  await expect.poll(async () => (await readPreview()).nonBlack, { message: 'processed cutout should paint visible pixels' }).toBeGreaterThan(0);

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('MBDTF keeps the photo centered and applies mosaic blocks to preview and PNG export', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Create with MBDTF' }).click();

  const preview = page.locator('#preview');
  await expect(preview).toBeVisible();
  await expect(page.locator('#photo-state')).toHaveText('Sample preview');
  await expect(page.locator('#mosaic')).toHaveValue('0');
  await expect(page.locator('#mosaic-value')).toHaveText('0 px');

  const previewVariance = () => preview.evaluate(canvasElement => {
    const canvas = canvasElement as HTMLCanvasElement;
    const context = canvas.getContext('2d')!;
    const ratio = canvas.width / 3000;
    const regionSize = 160;
    const left = Math.floor(1500 * ratio - regionSize / 2);
    const top = Math.floor(1500 * ratio - regionSize / 2);
    const { data } = context.getImageData(left, top, regionSize, regionSize);
    let sum = 0, sumSquares = 0, count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const luminance = (data[i]! + data[i + 1]! + data[i + 2]!) / 3;
      sum += luminance;
      sumSquares += luminance * luminance;
      count++;
    }
    const mean = sum / count;
    return sumSquares / count - mean * mean;
  });
  await expect.poll(previewVariance, { message: 'MBDTF should render its sample photo before upload' }).toBeGreaterThan(100);

  const previewTransitions = () => preview.evaluate(canvasElement => {
    const canvas = canvasElement as HTMLCanvasElement;
    const context = canvas.getContext('2d')!;
    const ratio = canvas.width / 3000;
    const left = Math.floor(800 * ratio);
    const right = Math.floor(2200 * ratio);
    const top = Math.floor(1500 * ratio);
    const { data } = context.getImageData(left, top, right - left, 1);
    let transitions = 0;
    for (let i = 4; i < data.length; i += 4) if (data[i] !== data[i - 4]) transitions++;
    return transitions;
  });

  const size = 96;
  const pixels = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const value = Math.round(x / (size - 1) * 255);
    const index = (y * size + x) * 3;
    pixels[index] = value;
    pixels[index + 1] = value;
    pixels[index + 2] = value;
  }
  const gradient = await sharp(pixels, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer();
  await page.locator('#photo-file').setInputFiles({ name: 'mosaic-gradient.png', mimeType: 'image/png', buffer: gradient });
  await expect(page.locator('#photo-state')).toHaveText('mosaic-gradient.png');
  await expect.poll(previewVariance, { message: 'uploaded image should render in the centered frame' }).toBeGreaterThan(100);
  await expect.poll(previewTransitions, { message: 'zero mosaic should keep the photo crisp' }).toBeGreaterThan(50);
  const crispPreviewTransitions = await previewTransitions();
  const downloadCover = async () => {
    const downloadReady = page.waitForEvent('download');
    await page.locator('#download').click();
    const download = await downloadReady;
    expect(download.suggestedFilename()).toMatch(/^pressed-mbdtf-\d{4}-\d{2}-\d{2}\.png$/);
    const outputPath = await download.path();
    expect(outputPath).toBeTruthy();
    return outputPath!;
  };

  const crispPath = await downloadCover();
  const crispMetadata = await sharp(crispPath).metadata();
  expect(crispMetadata.width).toBe(3000);
  expect(crispMetadata.height).toBe(3000);
  const redCorner = await sharp(crispPath).extract({ left: 0, top: 0, width: 1, height: 1 }).removeAlpha().raw().toBuffer();
  expect(redCorner[0]!).toBeGreaterThan(200);
  expect(redCorner[1]!).toBeLessThan(80);
  const goldFrame = await sharp(crispPath).extract({ left: 730, top: 1500, width: 1, height: 1 }).removeAlpha().raw().toBuffer();
  expect(goldFrame[0]!).toBeGreaterThan(180);
  expect(goldFrame[1]!).toBeGreaterThan(130);
  const advisory = await sharp(crispPath).extract({ left: 2500, top: 2620, width: 400, height: 280 }).removeAlpha().raw().toBuffer();
  let advisoryInk = 0, advisoryBone = 0;
  for (let i = 0; i < advisory.length; i += 3) {
    if (advisory[i]! < 60 && advisory[i + 1]! < 45 && advisory[i + 2]! < 60) advisoryInk++;
    if (advisory[i]! > 220 && advisory[i + 1]! > 200 && advisory[i + 2]! > 160) advisoryBone++;
  }
  expect(advisoryInk).toBeGreaterThan(40_000);
  expect(advisoryBone).toBeGreaterThan(30_000);

  await page.locator('#mosaic').evaluate(element => {
    const slider = element as HTMLInputElement;
    slider.value = '120';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#mosaic-value')).toHaveText('120 px');
  await expect.poll(previewTransitions, { message: 'mosaic slider should create larger blocks in the live preview' }).toBeLessThan(crispPreviewTransitions * 0.6);
  const mosaicPath = await downloadCover();
  const lineTransitions = async (path: string) => {
    const line = await sharp(path).extract({ left: 760, top: 1500, width: 1480, height: 1 }).greyscale().raw().toBuffer();
    let transitions = 0;
    for (let i = 1; i < line.length; i++) if (line[i] !== line[i - 1]) transitions++;
    return transitions;
  };
  expect(await lineTransitions(mosaicPath)).toBeLessThan((await lineTransitions(crispPath)) * 0.6);
  expect(pageErrors).toEqual([]);
});

test('sticker library has all designs and adds, edits, drags, and exports stickers', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Create with MBDTF' }).click();

  await expect(page.locator('#sticker-count')).toHaveText('64 designs');
  await expect(page.locator('.sticker-pick')).toHaveCount(64);
  await expect.poll(() => page.locator('.sticker-thumb img').first().evaluate(element => (element as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const thumbnailFit = await page.locator('.sticker-thumb img').first().evaluate(element => {
    const image = element as HTMLImageElement;
    const rect = image.getBoundingClientRect();
    const thumbRect = image.parentElement!.getBoundingClientRect();
    return { imageWidth: rect.width, imageHeight: rect.height, thumbWidth: thumbRect.width, thumbHeight: thumbRect.height };
  });
  expect(thumbnailFit.imageWidth).toBeLessThanOrEqual(thumbnailFit.thumbWidth + 1);
  expect(thumbnailFit.imageHeight).toBeLessThanOrEqual(thumbnailFit.thumbHeight + 1);
  await page.screenshot({ path: 'test-results/sticker-editor.png', fullPage: true });

  const downloadCover = async () => {
    const ready = page.waitForEvent('download');
    await page.locator('#download').click();
    const download = await ready;
    expect(download.suggestedFilename()).toMatch(/^pressed-mbdtf-\d{4}-\d{2}-\d{2}\.png$/);
    const path = await download.path();
    expect(path).toBeTruthy();
    return path!;
  };
  const plainPath = await downloadCover();

  await page.getByRole('button', { name: 'Accent', exact: true }).click();
  await expect(page.locator('.sticker-pick')).not.toHaveCount(64);
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByRole('button', { name: 'Add Runaway sticker' }).click();
  await expect(page.locator('#sticker-editing')).toBeVisible();
  await expect(page.locator('#placed-stickers')).toContainText('Runaway');
  await expect(page.locator('#sticker-selection-outline')).toBeVisible();

  await page.locator('#sticker-size').evaluate(element => {
    const input = element as HTMLInputElement;
    input.value = '1200';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#sticker-size-value')).toHaveText('1200 px');
  await page.locator('#sticker-rotation').evaluate(element => {
    const input = element as HTMLInputElement;
    input.value = '-18';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#sticker-rotation-value')).toHaveText('-18°');

  const stickerPath = await downloadCover();
  const plainRegion = await sharp(plainPath).extract({ left: 800, top: 800, width: 1400, height: 1400 }).removeAlpha().raw().toBuffer();
  const stickerRegion = await sharp(stickerPath).extract({ left: 800, top: 800, width: 1400, height: 1400 }).removeAlpha().raw().toBuffer();
  let changedPixels = 0;
  for (let i = 0; i < plainRegion.length; i += 3) {
    if (Math.abs(plainRegion[i]! - stickerRegion[i]!) + Math.abs(plainRegion[i + 1]! - stickerRegion[i + 1]!) + Math.abs(plainRegion[i + 2]! - stickerRegion[i + 2]!) > 24) changedPixels++;
  }
  expect(changedPixels).toBeGreaterThan(500);
  expect((await sharp(stickerPath).metadata()).width).toBe(3000);

  const canvasBounds = await page.locator('#preview').boundingBox();
  expect(canvasBounds).toBeTruthy();
  const beforeDrag = await page.locator('#sticker-selection-outline').evaluate(element => Number.parseFloat((element as HTMLElement).style.left));
  await page.mouse.move(canvasBounds!.x + canvasBounds!.width / 2, canvasBounds!.y + canvasBounds!.height / 2);
  await page.mouse.down();
  await page.mouse.move(canvasBounds!.x + canvasBounds!.width / 2 + 55, canvasBounds!.y + canvasBounds!.height / 2 + 35);
  await page.mouse.up();
  const afterDrag = await page.locator('#sticker-selection-outline').evaluate(element => Number.parseFloat((element as HTMLElement).style.left));
  expect(afterDrag).toBeGreaterThan(beforeDrag + 20);

  await page.locator('#remove-selected-sticker').click();
  await expect(page.locator('#sticker-editing')).toBeHidden();
  await expect(page.locator('#placed-stickers')).toContainText('No stickers on the cover yet.');
  expect(pageErrors).toEqual([]);
});
