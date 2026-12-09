import { defineConfig } from '@playwright/test';

// ค่าเริ่มต้น: build โหมด test (ชี้ Supabase จำลอง) แล้วเปิด vite preview
// ตั้ง BASE_URL เพื่อรันเทสต์ชุดเดียวกันกับเว็บที่เปิดไว้แล้ว
const external = !!process.env.BASE_URL;
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 180_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:4173',
    viewport: { width: 390, height: 844 },
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
    geolocation: { latitude: 13.74432, longitude: 100.54352 },
    permissions: ['geolocation'],
    trace: 'retain-on-failure',
  },
  webServer: external
    ? undefined
    : {
        command:
          'npx vite build --mode test && npx vite preview --mode test --outDir dist-test --port 4173 --strictPort',
        url: 'http://localhost:4173',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
