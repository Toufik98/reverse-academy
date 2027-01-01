import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { COPY } from '../../src/lib/visite/copy';
import { FIRST_ERROR } from '../../src/lib/visite/exercises';

const AXE = {
	runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
	rules: { 'label-content-name-mismatch': { enabled: true } }
};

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

test('the published site has no admin area, even with a token', async ({ page, request }) => {
	for (const path of ['', '/login', '/paths', '/paths/new', '/paths/x', '/import']) {
		for (const Cookie of ['', 'ra-admin-token=x']) {
			const response = await request.get(`fr/admin${path}`, { headers: { Cookie }, maxRedirects: 0 });
			expect([path, response.status()]).toEqual([path, 404]);
		}
	}
	await page.goto('fr/admin/login');
	await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible();
	await expect(page.locator('input, form')).toHaveCount(0);
});

test('an address without a language leads to the page in the language of the visitor', async ({ playwright, baseURL }) => {
	const root = new URL(baseURL!).pathname;
	const ask = async (path: string, headers: Record<string, string>) => {
		const visitor = await playwright.request.newContext({ baseURL, extraHTTPHeaders: headers });
		const first = await visitor.get(path, { maxRedirects: 0 });
		const last = await visitor.get(path);
		await visitor.dispose();
		return [path, first.status(), first.headers().location, last.status(), new URL(last.url()).pathname];
	};
	const targets: Record<string, string> = {
		visite: 'visite',
		'visite?n=2': 'visite',
		explore: 'visite',
		'explore/abc': 'visite',
		learn: 'visite',
		'learn/x/y': 'visite',
		'auth/register': 'auth/register',
		'auth/login': 'auth/register',
		auth: 'auth/register',
		profile: 'auth/register',
		'profile/settings': 'auth/register'
	};
	for (const [accept, locale] of [['fr-FR,fr;q=0.9', 'fr'], ['en-GB,en;q=0.9,fr;q=0.5', 'en'], ['de-DE', 'en']]) {
		for (const [path, target] of Object.entries(targets)) {
			expect(await ask(path, { 'Accept-Language': accept })).toEqual([
				path,
				307,
				`${root}${locale}/${path}`,
				200,
				`${root}${locale}/${target}`
			]);
		}
	}
	// The language already chosen on the site comes first.
	const chosen = await ask('visite', { 'Accept-Language': 'en', Cookie: 'ra-locale=fr' });
	expect(chosen[2]).toBe(`${root}fr/visite`);
});

test('an unknown address without a language is explained in both, with a way home', async ({ page, baseURL }) => {
	const response = await page.goto('nowhere/at-all');
	expect(response?.status()).toBe(404);
	await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
	await expect(page.locator('[lang=fr]').getByRole('heading', { name: 'Page introuvable' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', /\/en$/);
	await page.getByRole('link', { name: "Aller à l'accueil" }).click();
	await expect(page).toHaveURL(`${baseURL}fr`);
});

test('every page sends the same policy with a new nonce, and respects it', async ({ page, request }) => {
	const policy = async (path: string) =>
		(await request.get(path)).headers()['content-security-policy'] ?? `none for ${path}`;
	const nonce = /'nonce-([^']+)'/;
	const first = await policy('fr');
	const seen = new Set([nonce.exec(first)?.[1]]);
	const paths = ['fr', 'en/visite', 'fr/learn/sql-query-detective', 'fr/auth/register', 'fr/admin', 'fr/nowhere', 'nowhere'];
	for (const path of paths) {
		const sent = await policy(path);
		expect([path, sent.replace(nonce, '')]).toEqual([path, first.replace(nonce, '')]);
		seen.add(nonce.exec(sent)?.[1]);
	}
	expect(seen.size).toBe(paths.length + 1);
	for (const directive of ["object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"]) {
		expect(first).toContain(directive);
	}

	const blocked: string[] = [];
	page.on('console', (message) => {
		if (/content.security.policy/i.test(message.text())) blocked.push(message.text());
	});
	await page.addInitScript(() => localStorage.setItem('ra:theme', 'light'));
	for (const path of paths) {
		await page.goto(path);
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
		await page.waitForLoadState('networkidle');
	}
	expect(blocked).toEqual([]);
});

test('the name of the logo says what is seen', async ({ page }) => {
	for (const [width, seen] of [[360, 'RA'], [1440, 'RA Reverse Academy']] as const) {
		await page.setViewportSize({ width, height: 800 });
		await page.goto('fr');
		const logo = page.getByRole('navigation').getByRole('link').first();
		await expect(logo).toHaveAccessibleName(new RegExp(`^${seen}.*accueil$`));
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
			for (const path of ['fr', 'en', 'fr/auth/register', 'en/nowhere', 'nowhere']) {
				await page.goto(path);
				await page.waitForLoadState('networkidle');
				expect(
					await page.evaluate(
						() => document.documentElement.scrollWidth - document.documentElement.clientWidth
					)
				).toBe(0);
				const { violations } = await new AxeBuilder({ page })
					.options(AXE)
					.analyze();
				expect([path, ...violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(' ')}`)]).toEqual([path]);
			}
		});
	}
}
