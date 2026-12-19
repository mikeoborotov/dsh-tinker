import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { harness } from './host.mjs';
import { acknowledgeOnPrevious, exercise, verifyRestart } from './ui.mjs';

const folder = process.env.COMPAT_REPORT;
const { versions, artifact } = JSON.parse(fs.readFileSync(path.join(folder, 'plan.json'), 'utf8'));

async function guard(page, baseURL) {
  const issues = [];
  const context = page.context();
  await context.routeWebSocket(new RegExp(`^(?!ws://127[.]0[.]0[.]1:${new URL(baseURL).port}/)`), ws => {
    issues.push('Non-test websocket');
    return ws.close();
  });
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== baseURL && !['data:', 'blob:'].includes(url.protocol)) {
      issues.push('Non-test HTTP request');
      return route.abort();
    }
    if (/initializeDefault/i.test(url.pathname)) return route.abort();
    return route.continue();
  });
  page.on('pageerror', e => issues.push(`Page error: ${e.name}`));
  page.on('console', message => {
    if (message.type() !== 'error') return;
    if (/initializeDefault/i.test(message.location().url) && message.text() === 'Failed to load resource: net::ERR_FAILED') return;
    issues.push(message.text().replace(/https?:\/\/\S+/g, '[url]').slice(0, 120));
  });
  return issues;
}

for (const runtime of versions) {
  test(`${runtime.version} (${runtime.kind})`, async ({ page, browser }) => {
    const result = { version: runtime.version, edge: browser.version(), hosts: [], stage: 'install' };
    const host = harness(runtime, artifact, result);
    try {
      if (runtime.upgradeFrom) {
        result.stage = 'onboarding';
        await test.step(`Acknowledge Preview Notice on stock ${runtime.upgradeFrom} before upgrading`, async () => {
          const previous = await host.start({ previous: true });
          const setup = await browser.newPage({ serviceWorkers: 'block' });
          try {
            const issues = await guard(setup, previous.baseURL);
            await acknowledgeOnPrevious(setup, previous);
            expect(issues).toEqual([]);
          } finally {
            await setup.close();
            await host.stop();
          }
        });
        result.stage = 'install';
      }
      await test.step('Offline install and file verification', () => host.install());
      result.stage = 'boot';
      const first = await test.step('Start isolated Host', () => host.start());
      const issues = await guard(page, first.baseURL);
      result.stage = 'interface';
      const saved = await exercise(page, first);
      result.webRelease = await page.evaluate(() => window.__DSH_BOOT__?.release?.version ?? null);
      result.recordCount = saved.count;
      result.stateSha256 = saved.digest;
      expect(issues).toEqual([]);
      result.stage = 'restart';
      const second = await test.step('Restart Host on the same origin', async () => {
        await page.goto('about:blank');
        await host.stop();
        return host.start();
      });
      result.stage = 'persistence';
      await verifyRestart(page, second, saved);
      expect(issues).toEqual([]);
      await page.goto('about:blank');
      result.stage = 'cleanup';
      await host.stop();
      result.stage = 'complete';
    } finally {
      try { await host.stop(); }
      finally { fs.writeFileSync(path.join(folder, `${runtime.version}.json`), JSON.stringify(result)); }
    }
  });
}
