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
