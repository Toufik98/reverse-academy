import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { COPY } from '../../src/lib/visite/copy';
import { FIRST_ERROR } from '../../src/lib/visite/exercises';

const pages = ['', '/visite', '/auth/register'];

test('the home page leads to the tour, and shows a real error', async ({ page }) => {
	const failed: string[] = [];
	page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));
	page.on('pageerror', (error) => failed.push(error.message));
	await page.goto('fr');
	await page.waitForLoadState('networkidle');
	expect(failed).toEqual([]);

	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	await expect(page.getByText(FIRST_ERROR.message)).toBeVisible();
	await expect(page.locator('textarea, input, form')).toHaveCount(0);
	await page.getByRole('main').getByRole('link', { name: 'Commencer la visite' }).click();
	await expect(page).toHaveURL(/\/fr\/visite$/);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(COPY.fr.title);
});

for (const locale of ['en', 'fr']) {
	test(`${locale}: no public page asks for an account`, async ({ page }) => {
		for (const path of pages) {
			const response = await page.goto(`${locale}${path}`);
			expect(response?.status()).toBe(200);
			await expect(page.locator('input, form')).toHaveCount(0);
			const links = await page
				.locator('a[href]')
				.evaluateAll((all) => all.map((a) => (a as HTMLAnchorElement).pathname));
			const own = path === '/auth/register' ? /\/auth\/register$/ : /^$/;
			expect(
				links.filter((x) => /\/(auth|profile|onboarding|explore|learn)(\/|$)/.test(x) && !own.test(x))
			).toEqual([]);
		}
	});

	test(`${locale}: old addresses lead somewhere useful`, async ({ request, baseURL }) => {
		const to = (path: string) => `${new URL(baseURL!).pathname}${locale}${path}`;
		const expected: Record<string, string> = {
			explore: '/visite',
			'explore/programming': '/visite',
			'learn/sql-query-detective': '/visite',
			'learn/sql-query-detective/step-1': '/visite',
			'auth/login': '/auth/register',
			'auth/forgot-password': '/auth/register',
			'auth/reset-password/x': '/auth/register',
			'auth/github': '/auth/register',
			profile: '/auth/register',
			'profile/settings': '/auth/register',
			onboarding: '/auth/register'
		};
		for (const [from, target] of Object.entries(expected)) {
			const response = await request.get(`${locale}/${from}`, { maxRedirects: 0 });
			expect([from, response.status(), response.headers().location]).toEqual([from, 307, to(target)]);
		}
	});
}

test('the site relays nothing but the health of the API', async ({ request }) => {
	expect([200, 503]).toContain((await request.get('api/health')).status());
	for (const path of ['paths', 'paths/x', 'achievements', 'achievements/x', 'progress/x', 'users/x']) {
		expect([path, (await request.get(`api/${path}`)).status()]).toEqual([path, 404]);
	}
	for (const path of ['execute', 'v1/execute', 'progress/x/step/y']) {
		expect([path, (await request.post(`api/${path}`, { data: {} })).status()]).toEqual([path, 404]);
	}
});

test('changing language keeps the page and the repair', async ({ page }) => {
	await page.goto('fr/visite?n=2');
	await page.getByRole('link', { name: /Read in English/ }).click();
	await expect(page).toHaveURL(/\/en\/visite\?n=2$/);
	await expect(page.getByRole('heading', { level: 2 })).toHaveText(COPY.en.exercises.property.title);
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('the root follows the language of the browser', async ({ request }) => {
	for (const [header, locale] of [['fr-FR,fr;q=0.9', 'fr'], ['de-DE', 'en']]) {
		const response = await request.get('', { headers: { 'Accept-Language': header, Cookie: '' }, maxRedirects: 0 });
		expect(response.headers().location).toMatch(new RegExp(`/${locale}$`));
	}
});

test('an unknown address says so, in the right language', async ({ page }) => {
	const response = await page.goto('fr/nulle/part');
	expect(response?.status()).toBe(404);
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
	await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
});

test.describe('before any script runs', () => {
	test.use({ javaScriptEnabled: false });

	test('addresses and links are already right', async ({ page, baseURL }) => {
		await page.goto('en/visite?n=2');
		const canonical = await page.locator('link[rel=canonical]').getAttribute('href');
		expect(canonical).toBe(`${baseURL}en/visite`);
		await page.getByRole('link', { name: /Lire en français/ }).click();
		await expect(page).toHaveURL(`${baseURL}fr/visite?n=2`);
	});
});

for (const width of [360, 1440]) {
	for (const colorScheme of ['dark', 'light'] as const) {
		test(`${width} px, ${colorScheme}: home and account pages are readable`, async ({ page }) => {
			await page.setViewportSize({ width, height: 800 });
			await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
			for (const path of ['fr', 'en', 'fr/auth/register', 'en/nowhere']) {
				await page.goto(path);
				await page.waitForLoadState('networkidle');
				expect(
					await page.evaluate(
						() => document.documentElement.scrollWidth - document.documentElement.clientWidth
					)
				).toBe(0);
				const { violations } = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
					.analyze();
				expect([path, ...violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(' ')}`)]).toEqual([path]);
			}
		});
	}
}
