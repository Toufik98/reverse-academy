import { defineConfig, devices } from '@playwright/test';

/** Address of the running site, base path included. Without it, the site is built and started. */
const deployed = process.env.PLAYWRIGHT_BASE_URL;
const base = `${process.env.BASE_PATH ?? ''}/`;

export default defineConfig({
	testDir: './tests/e2e',
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	workers: process.env.CI ? 2 : 1,
	reporter: process.env.CI ? [['github'], ['list']] : 'list',
	timeout: 60_000,
	use: {
		// The trailing slash matters: tests open 'fr/visite', never '/fr/visite'.
		baseURL: deployed ? deployed.replace(/\/?$/, '/') : `http://localhost:4173${base}`,
		trace: 'retain-on-failure'
	},
	projects: [
		{ name: 'chromium', use: devices['Desktop Chrome'] },
		{ name: 'mobile-chrome', use: devices['Pixel 5'] },
		{ name: 'firefox', use: devices['Desktop Firefox'] },
		{ name: 'webkit', use: devices['iPhone 13'] }
	],
	webServer: deployed
		? undefined
		: {
				command: 'npm run build && PORT=4173 ORIGIN=http://localhost:4173 node build',
				url: `http://localhost:4173${base}en`,
				timeout: 300_000,
				reuseExistingServer: !process.env.CI
			}
});
