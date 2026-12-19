import { defineConfig } from '@playwright/test';
import path from 'node:path';

const report = process.env.COMPAT_REPORT;
if (!report) throw new Error('Run via tests/compat/run.py');
export default defineConfig({
  testDir: '.', testMatch: 'host.spec.mjs', workers: Number(process.env.COMPAT_WORKERS),
  fullyParallel: true, retries: 0, forbidOnly: true, timeout: 150_000,
  expect: { timeout: 10_000 }, outputDir: path.join(report, 'artifacts'),
  reporter: [
    ['html', { outputFolder: path.join(report, 'html'), open: 'never' }],
    ['json', { outputFile: path.join(report, 'playwright.json') }],
  ],
  use: {
    channel: 'msedge', headless: true, locale: 'en-US', colorScheme: 'dark',
    viewport: { width: 1360, height: 940 }, serviceWorkers: 'block',
    trace: 'retain-on-failure', screenshot: 'only-on-failure', actionTimeout: 12_000,
    launchOptions: { executablePath: process.env.COMPAT_EDGE, args: ['--disable-background-networking', '--disable-sync',
      '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] },
  },
});
