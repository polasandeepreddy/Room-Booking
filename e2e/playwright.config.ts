import { defineConfig, devices } from '@playwright/test';

/**
 * The site is served by the Firebase Hosting emulator (port 5000) and talks to
 * the Firestore/Auth emulators. Run everything with:
 *   npx firebase-tools emulators:exec --project demo-tirupati --only firestore,auth,hosting "cd e2e && npm test"
 */
export default defineConfig({
  testDir: './tests',
  globalSetup: './seed.ts',
  fullyParallel: false,
  workers: 1, // the tests share one emulator database and run as one story
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:5000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    timezoneId: 'Asia/Kolkata',
    // CI has no graphics card: animating the 3D banner there makes the page too
    // slow to test. This uses the site's own still version of the banner.
    contextOptions: { reducedMotion: 'reduce' },
  },
  projects: [{ name: 'phone', use: { ...devices['Pixel 7'] } }],
});
