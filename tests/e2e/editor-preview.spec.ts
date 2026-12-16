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

test('MBDTF keeps the photo centered and applies the blur slider to preview and PNG export', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto('/');
  await page.getByRole('button', { name: 'Create with MBDTF' }).click();

  const preview = page.locator('#preview');
  await expect(preview).toBeVisible();
  await expect(page.locator('#photo-state')).toHaveText('Sample preview');
  await expect(page.locator('#blur')).toHaveValue('0');
  await expect(page.locator('#blur-value')).toHaveText('0 px');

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

  const size = 96;
  const pixels = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const value = (Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 0 ? 245 : 12;
    const index = (y * size + x) * 3;
    pixels[index] = value;
    pixels[index + 1] = value;
    pixels[index + 2] = value;
  }
  const checker = await sharp(pixels, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer();
  await page.locator('#photo-file').setInputFiles({ name: 'blur-checker.png', mimeType: 'image/png', buffer: checker });
  await expect(page.locator('#photo-state')).toHaveText('blur-checker.png');
  await expect.poll(previewVariance, { message: 'uploaded image should render in the centered frame' }).toBeGreaterThan(100);
  const crispPreviewVariance = await previewVariance();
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

  await page.locator('#blur').evaluate(element => {
    const slider = element as HTMLInputElement;
    slider.value = '40';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#blur-value')).toHaveText('40 px');
  await expect.poll(previewVariance, { message: 'blur slider should visibly soften the live preview' }).toBeLessThan(crispPreviewVariance);
  const blurryPath = await downloadCover();
  const photoCrop = { left: 1100, top: 1100, width: 800, height: 800 };
  const crispPhoto = await sharp(crispPath).extract(photoCrop).greyscale().raw().toBuffer();
  const blurryPhoto = await sharp(blurryPath).extract(photoCrop).greyscale().raw().toBuffer();
  const variance = (buffer: Buffer) => {
    const values = [...buffer];
    const mean = values.reduce((total, value) => total + value, 0) / values.length;
    return values.reduce((total, value) => total + (value - mean) ** 2, 0) / values.length;
  };
  expect(variance(blurryPhoto)).toBeLessThan(variance(crispPhoto));
  expect(pageErrors).toEqual([]);
});
