import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

const comparisons = ['account-sidebar', 'chat-flag', 'folders', 'model-logos', 'sidebar-branding', 'workspace-sidebar'];

async function measureImage({ src, comparison }) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const { naturalWidth: width, naturalHeight: height } = image;
  const context = new OffscreenCanvas(width, height).getContext('2d');
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);

  // Scan all rows so rounded corners do not count as side margins.
  let left = width, right = width;
  for (let i = 0; i < width * height; i++) {
    if (data[i * 4 + 3] !== 255) continue;
    const x = i % width;
    left = Math.min(left, x);
    right = Math.min(right, width - 1 - x);
  }
  const bounds = { width, left, right, visible: Math.max(0, width - left - right) };
  if (!comparison) return { bounds };

  const pixel = (x, y) => (y * width + x) * 4;
  const opaque = (x, y) => data[pixel(x, y) + 3] === 255;
  const outline = (x, y) => {
    const i = pixel(x, y);
    return data[i] === 65 && data[i + 1] === 65 && data[i + 2] === 68 && data[i + 3] === 255;
  };
  // Sample the 1 px arc at pixel centers. Antialiasing blends it with the panel or transparency.
  function rounded(x, y, dx, dy) {
    if (data[pixel(x, y) + 3] !== 0) return false;
    for (let u = 0; u < 10; u++) {
      for (let v = 0; v < 10; v++) {
        const radius = Math.hypot(9.5 - u, 9.5 - v);
        if (radius < 9 || radius >= 10) continue;
        const i = pixel(x + u * dx, y + v * dy);
        if (data[i + 3] < 128 || Math.abs(data[i] - 65) > 13 ||
            Math.abs(data[i + 1] - 65) > 13 || Math.abs(data[i + 2] - 68) > 13) return false;
      }
    }
    return true;
  }
  // Both panels start at the top, but their heights can differ. Ignore the arrow.
  function checkPanel(start, direction) {
    let w = 0, h = 0;
    while (w < width && opaque(start + direction * w, Math.floor(height / 2))) w++;
    while (h < height && opaque(start + direction * Math.floor(w / 2), h)) h++;
    if (w <= 20 || w >= width / 2 || h <= 20) return `Invalid panel: ${w}x${h}`;
    const end = start + direction * (w - 1);
    for (const [x, dx] of [[start, direction], [end, -direction]]) {
      for (const [y, dy] of [[0, 1], [h - 1, -1]]) {
        if (!rounded(x, y, dx, dy)) return `Expected a rounded border at ${x},${y}`;
      }
    }
    // Outside the 10 px corners, the whole border must be exactly one pixel thick.
    for (let i = 10; i < w - 10; i++) {
      const x = start + direction * i;
      if (!outline(x, 0) || outline(x, 1)) return `Top border at x=${x}`;
      if (!outline(x, h - 1) || outline(x, h - 2)) return `Bottom border at x=${x}`;
    }
    for (let y = 10; y < h - 10; y++) {
      if (!outline(start, y) || outline(start + direction, y)) return `Outer border at y=${y}`;
      if (!outline(end, y) || outline(end - direction, y)) return `Inner border at y=${y}`;
    }
    return null;
  }
  return { bounds, before: checkPanel(0, 1), after: checkPanel(width - 1, -1) };
}

test('README screenshots have consistent visible widths and framed comparisons', async ({ page }) => {
  const readme = new URL('../../README.md', import.meta.url);
  const markdown = await readFile(readme, 'utf8');
  const paths = [...markdown.matchAll(/!\[[^\]]*\]\((docs\/images\/[a-z0-9-]+\.png)\)/g)].map(match => match[1]);
  expect(new Set(paths).size, 'Distinct README screenshots').toBe(13);
  const pairs = comparisons.map(name => `docs/images/${name}.png`);
  expect(paths).toEqual(expect.arrayContaining(pairs));

  for (const path of paths) {
    await test.step(path, async () => {
      const png = await readFile(new URL(path, readme), 'base64');
      const comparison = pairs.includes(path);
      const actual = await page.evaluate(measureImage, { src: `data:image/png;base64,${png}`, comparison });
      expect.soft(actual.bounds, path).toEqual(path === 'docs/images/account-appearance.png'
        ? { width: 760, left: 186, right: 186, visible: 388 }
        : { width: 760, left: 0, right: 0, visible: 760 });
      if (comparison) {
        expect.soft(actual.before, `${path}: before`).toBeNull();
        expect.soft(actual.after, `${path}: after`).toBeNull();
      }
    });
  }
});
