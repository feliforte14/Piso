const { defineConfig } = require('@playwright/test');

// Las pruebas comparten la base y se cuentan como una historia: van en orden y de a una.
module.exports = defineConfig({
  testDir: '.',
  workers: 1,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env.PISO_URL || 'http://localhost:8080',
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
    launchOptions: process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {},
  },
});
