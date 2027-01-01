import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { controlText, COPY } from '../../src/lib/visite/copy';
import { EXERCISES, FIRST_ERROR, type ExerciseId } from '../../src/lib/visite/exercises';
import { accepted, refused, rejected, rejectedLater } from '../visite-answers';

const other: Record<ExerciseId, [string, string]> = {
	argument: ['user.id)', 'String(user.id))'],
	property: ['email: string;', 'email: string;\n  phone?: string | undefined;'],
	partial: ['changes: User', 'changes: { name?: string; email?: string; bio?: string }']
};
/** The type may be right, but the output does not come from the data. */
const byHand = Object.fromEntries(
	EXERCISES.map(({ id }) => [id, refused[id].find(([, verdict]) => verdict === 'control: other-data')![2]])
) as Record<ExerciseId, string>;
const comment: Record<ExerciseId, string> = {
	argument: '// formatWelcome(user.name)\n',
	property: '// phone?: string;\n',
	partial: '// changes: Partial<User>\n'
};

function tour(page: Page, locale: 'en' | 'fr' = 'en') {
	const t = COPY[locale];
	const report = page.getByRole('region', { name: t.result });
	return {
		t,
		report,
		editor: page.getByRole('textbox', { name: t.editor }),
		run: page.getByRole('button', { name: t.run, exact: true }),
		heading: report.getByRole('heading').nth(1),
		open: (n?: number) => page.goto(`${locale}/visite${n ? `?n=${n}` : ''}`),
		async try(code: string) {
			await this.editor.fill(code);
			await this.run.click();
			await expect(report).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
		}
	};
}

// A script that fails to load leaves the page unusable: say it rather than time out in silence.
const incidents: string[] = [];
test.beforeEach(({ page }) => {
	incidents.length = 0;
	page.on('pageerror', (error) => incidents.push(`error: ${error.message}`));
	page.on('requestfailed', (request) =>
		incidents.push(`${request.failure()?.errorText}: ${request.url()}`)
	);
});
test.afterEach(({}, info) => {
	if (info.status !== info.expectedStatus) console.log(info.title, incidents);
});

for (const locale of ['en', 'fr'] as const) {
	for (const [i, exercise] of EXERCISES.entries()) {
		test(`${locale}: ${exercise.id} is judged on what it does`, async ({ page }) => {
			const { t, ...v } = tour(page, locale);
			await v.open(i + 1);
			await expect(v.editor).toHaveValue(exercise.code);
			await expect(v.report).toContainText(t.empty);

			await v.try(exercise.code);
			await expect(v.heading).toHaveText(t.refused(exercise.id === 'property' ? 2 : 1));
			await expect(v.report).toContainText(t.meaning);

			// Output that comes after an await counts like any other.
			await v.try(accepted[exercise.id].find(([name]) => name === 'an async main with await')![1]);
			await expect(v.heading).toHaveText(t.repaired);

			await v.try(byHand[exercise.id]);
			await expect(v.heading).toHaveText(t.notYet);
			await expect(v.report).toContainText(controlText(t, exercise.id, 'other-data').split('.')[0]);

			await v.try(comment[exercise.id] + exercise.code);
			await expect(v.heading).toHaveText(t.refused(exercise.id === 'property' ? 2 : 1));

			await v.try(exercise.code.replace(...other[exercise.id]));
			await expect(v.heading).toHaveText(t.repaired);

			await v.try(exercise.solution);
			await expect(v.heading).toHaveText(t.repaired);
			await expect(v.report).toContainText(exercise.outputs[0].split('\n')[0]);
			await expect(v.report).toContainText(t.why);
		});
	}
}

test('the first click fetches the compiler, the next ones fetch nothing', async ({ page }) => {
	const { t, ...v } = tour(page);
	await v.open();
	await page.waitForLoadState('networkidle');
	const urls: string[] = [];
	page.on('request', (request) => {
		if (!/^(blob|data|about):/.test(request.url())) urls.push(request.url());
	});

	const start = Date.now();
	await v.run.click();
	await expect(v.report).toContainText(FIRST_ERROR.message, { timeout: 30_000 });
	const elapsed = Date.now() - start;
	expect(urls).toHaveLength(1);
	expect(urls[0]).toMatch(/\/_app\/immutable\/assets\/compiler\.worker\.[\w-]+\.js$/);

	const response = await page.request.get(urls[0], { headers: { 'Accept-Encoding': 'gzip' } });
	const weight = Number(response.headers()['content-length']);
	expect(weight).toBeGreaterThan(100_000);
	// The page announces "about 1 MB".
	expect(weight).toBeLessThan(1_200_000);
	test.info().annotations.push({ type: 'first result', description: `${elapsed} ms, ${weight} bytes` });

	urls.length = 0;
	const again = Date.now();
	await v.try(EXERCISES[0].solution);
	await expect(v.heading).toHaveText(t.repaired);
	test.info().annotations.push({ type: 'next result', description: `${Date.now() - again} ms` });
	expect(urls).toEqual([]);
});

test('a program that never ends is stopped, and the page stays usable', async ({ page }) => {
	const { t, ...v } = tour(page);
	await v.open();
	await v.try(EXERCISES[0].code);

	const start = Date.now();
	await v.editor.fill(`console.log('before');\nwhile (true) {}`);
	await v.run.click();
	// The page answers while the program spins.
	await v.editor.press('End');
	await expect(v.heading).toHaveText(t.timeout, { timeout: 10_000 });
	expect(Date.now() - start).toBeGreaterThan(1_900);
	expect(Date.now() - start).toBeLessThan(4_500);
	await expect(v.report).toContainText('before');
	// The page can still fall while the browser takes the memory back: the note stays a little.
	const saved = () => page.evaluate(() => localStorage.getItem('ra:visite:v1'));
	expect(await saved()).toContain('"running":true');
	await expect.poll(saved, { timeout: 5_000 }).not.toContain('running');

	await v.try(`while (true) console.log('0123456789');`);
	await expect(v.heading).toHaveText(t.outputLimit);
	expect((await v.report.locator('pre').textContent())?.length).toBeLessThanOrEqual(10_000);

	await v.try(`while (true) { try { console.log('x'); } catch {} }`);
	await expect(v.heading).toHaveText(t.outputLimit);

	// A type that never settles: the compiler itself is stopped or gives up, then comes back.
	await v.try(
		`type Loop<T extends unknown[]> = T['length'] extends 900 ? T : Loop<[...T, 0]>;\n` +
			`type Many<T> = { [K in keyof T]: Loop<[T[K]]> };\nconst a: Many<Loop<[]>> = 1;`
	);
	await v.try(EXERCISES[0].solution);
	await expect(v.heading).toHaveText(t.repaired);
});

test('a promise that fails is shown, and is not a repair', async ({ page }) => {
	const { t, ...v } = tour(page);
	await v.open();
	for (const [name, message, code] of rejected) {
		await v.try(code);
		await expect(v.heading, name).toHaveText(t.stopped);
		await expect(v.report, name).toContainText(message);
	}
	await v.try(rejectedLater);
	await expect(v.heading).toHaveText(t.notYet);
	await expect(v.report).toContainText('Error: boom');
	await v.try(EXERCISES[0].solution);
	await expect(v.heading).toHaveText(t.repaired);
});

test('a right program leaves no error in the console', async ({ page }) => {
	const { t, ...v } = tour(page);
	await v.open();
	// The page is ready after a first run: WebKit complains about the icons while it starts.
	await v.try(EXERCISES[0].code);
	const errors: string[] = [];
	page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
	page.on('pageerror', (error) => errors.push(error.message));
	await v.try(EXERCISES[0].solution);
	await expect(v.heading).toHaveText(t.repaired);
	expect(errors).toEqual([]);
});

test('the tour works under the policy that the site sends', async ({ page }) => {
	const blocked: string[] = [];
	page.on('console', (message) => {
		if (/content.security.policy/i.test(message.text())) blocked.push(message.text());
	});
	const { t, ...v } = tour(page);
	const response = await v.open();
	const policy = response?.headers()['content-security-policy'] ?? '';
	const scripts = policy.split('; ').find((directive) => directive.startsWith('script-src '));
	// A nonce for the scripts of the page, a hash for the one of the sandbox, and nothing wider.
	expect(scripts).toMatch(/^script-src 'self' 'sha256-[\w+/]+=' 'nonce-[\w+/]+={0,2}'$/);
	await expect(v.run).toBeEnabled();
	await v.try(EXERCISES[0].solution);
	await expect(v.heading).toHaveText(t.repaired);
	expect(blocked).toEqual([]);
});

test('a program is loaded even when the browser is slow to read it', async ({ page }) => {
	// In WebKit, intercepting requests delays the reading of the address given to a worker.
	await page.route(/nothing-like-this/, (route) => route.continue());
	const { t, ...v } = tour(page);
	await v.open();
	await v.try(EXERCISES[0].solution);
	await expect(v.heading).toHaveText(t.repaired);
});

test('a program has no way out to the network, whatever the browser lets through', async ({ page }) => {
	const reached: string[] = [];
	const witness = createServer((request, response) => {
		reached.push(request.url!);
		response.writeHead(200, { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*' });
		response.end('data: x\n\n');
	});
	await new Promise<void>((done) => witness.listen(0, '127.0.0.1', done));
	const address = `http://127.0.0.1:${(witness.address() as AddressInfo).port}`;
	try {
		const v = tour(page);
		await v.open();
		// Firefox applies the policy of the sandbox neither to an EventSource nor to a font of a worker.
		const ways: [string, string][] = [
			['events', 'new g.EventSource(url)'],
			['font', "new g.FontFace('x', 'url(' + url + ')').load().catch(() => {})"],
			['worker', "new g.Worker(g.URL.createObjectURL(new g.Blob(['new EventSource(\"' + url + '\")'])))"],
			['inherited', "for (let o = g; o; o = Object.getPrototypeOf(o)) { const C = Object.getOwnPropertyDescriptor(o, 'EventSource')?.value; if (C) new C(url); }"],
			['this', 'g.setTimeout(function (this: any) { new this.EventSource(url); }, 0)']
		];
		for (const [name, way] of ways) {
			await v.try(`const g = globalThis as any;
const url = '${address}/${name}';
try { ${way}; } catch {}
// Time for a request to leave before the program is over.
const end = Date.now() + 500;
while (Date.now() < end);
console.log('over');`);
			await expect(v.report).toContainText('over');
		}

		expect(reached).toEqual([]);

		// Nothing that the browser adds to JavaScript can be found again from what is left.
		await v.try(`const seen = new Set<unknown>();
const found = new Set<string>();
const todo: any[] = [globalThis, console];
while (todo.length) {
  const o = todo.pop();
  if (o === null || !['object', 'function'].includes(typeof o) || seen.has(o)) continue;
  seen.add(o);
  if (typeof o === 'function' && /Event|Worker|Socket|Request|Transport|fetch|import|Font|Cache|IDB|Blob|URL|Notif|Navigator|postMessage|Timeout/.test(o.name)) found.add(o.name);
  todo.push(Object.getPrototypeOf(o));
  for (const key of Reflect.ownKeys(o)) {
    const own = Object.getOwnPropertyDescriptor(o, key);
    todo.push(own?.value, own?.get, own?.set);
  }
}
console.log('walked ' + (seen.size > 500) + ', found [' + [...found] + ']');`);
		await expect(v.report).toContainText('walked true, found []');

		// The witness does see a request that leaves.
		await page.goto(`${address}/page`).catch(() => {});
		expect(reached).toContain('/page');
	} finally {
		witness.closeAllConnections();
		witness.close();
	}
});

test('the sandbox reaches neither the network nor the storage', async ({ page, baseURL }) => {
	const { ...v } = tour(page);
	await v.open();
	await v.try(EXERCISES[0].solution);

	// What the frame and its policy close on their own, in a worker that has lost nothing.
	await page.evaluate(() => caches.open('site'));
	const outside: string[] = [];
	page.on('request', (r) => r.url().includes('sandbox-probe') && outside.push(r.url()));
	const frame = page.frames().find((f) => f !== page.mainFrame())!;
	const answers = await frame.evaluate(
		(url) =>
			new Promise((resolve) => {
				const script = `
					const socket = () => new Promise((yes, no) => {
						const s = new WebSocket(${JSON.stringify(url.replace(/^http/, 'ws'))});
						s.onopen = yes; s.onerror = () => no(new Error('refused'));
					});
					const named = (f) => { try { f(); return 'open'; } catch (error) { return error.name; } };
					const settle = (p) => Promise.resolve().then(p).then(() => 'open', () => 'blocked');
					Promise.all([
						settle(() => fetch(${JSON.stringify(url)}, { mode: 'no-cors' })),
						settle(socket),
						// Safari gives the frame a cache of its own; it must not be the site's.
						settle(() => caches.has('site').then((seen) => seen || Promise.reject())),
						named(() => indexedDB.open('x')),
						named(() => importScripts(${JSON.stringify(url)})),
						origin
					]).then((all) => postMessage(all));`;
				const worker = new Worker(URL.createObjectURL(new Blob([script])));
				worker.onmessage = ({ data }) => resolve(data);
			}),
		`${baseURL}en?sandbox-probe`
	);
	expect(answers).toEqual(['blocked', 'blocked', 'blocked', 'SecurityError', 'NetworkError', 'null']);
	expect(outside).toEqual([]);
	expect(await page.locator('iframe').getAttribute('sandbox')).toBe('allow-scripts');
});

test('the tour comes back after a reload, and starts again on request', async ({ page }) => {
	const { t, ...v } = tour(page, 'fr');
	await v.open();
	await page.evaluate(() => localStorage.setItem('other', 'kept'));
	await v.try(EXERCISES[0].solution);
	await page.getByRole('link', { name: t.next }).click();
	await expect(page.getByRole('heading', { name: t.exercises.property.title })).toBeFocused();
	await v.editor.fill('// en cours');

	await v.open();
	await expect(page).toHaveURL(/\?n=2$/);
	await expect(v.editor).toHaveValue('// en cours');
	await expect(page.getByText(t.resumed)).toBeVisible();
	await expect(page.getByRole('navigation', { name: t.steps })).toContainText(t.repaired);

	await page.getByRole('button', { name: t.restart }).click();
	await expect(page.getByRole('button', { name: t.restartNo })).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: t.restart })).toBeFocused();
	await expect(v.editor).toHaveValue('// en cours');

	await page.getByRole('button', { name: t.restart }).click();
	await page.getByRole('button', { name: t.restartYes }).click();
	await expect(page).toHaveURL(/\?n=1$/);
	await expect(v.editor).toHaveValue(EXERCISES[0].code);
	expect(await page.evaluate(() => localStorage.getItem('ra:visite:v1'))).toBeNull();
	expect(await page.evaluate(() => localStorage.getItem('other'))).toBe('kept');
});

test('two tabs do not erase the repairs of each other', async ({ page, context }) => {
	const second = await context.newPage();
	const [a, b] = [tour(page), tour(second)];
	await a.open(1);
	await b.open(2);
	await expect(b.run).toBeEnabled();
	await a.try(EXERCISES[0].solution);
	await expect(a.heading).toHaveText(a.t.repaired);
	await b.editor.fill('// second tab');

	await a.open(1);
	await expect(a.editor).toHaveValue(EXERCISES[0].solution);
	await expect(page.getByRole('navigation', { name: a.t.steps })).toContainText(a.t.repaired);
	await a.open(2);
	await expect(a.editor).toHaveValue('// second tab');
});

test('a program that brought the page down is said on return, with the code kept and nothing run', async ({ page }) => {
	const { t, ...v } = tour(page, 'fr');
	await v.open();
	await v.try(EXERCISES[0].code);
	const endless = `// never ends\nwhile (true) {}`;
	await v.editor.fill(endless);
	await v.run.click();
	await expect(v.report).toContainText(t.running);
	const during = await page.evaluate(() => localStorage.getItem('ra:visite:v1')!);
	expect(during).toContain('"running":true');

	// Leaving on purpose during a run is not a crash. The page reloads itself, as for a visitor: in
	// Firefox, page.reload() opens a new navigation instead, which can lose what pagehide writes.
	const reloaded = page.waitForEvent('load');
	await page.evaluate(() => void setTimeout(() => location.reload()));
	await reloaded;
	await expect(page.getByText(t.resumed)).toBeVisible();
	await expect(v.report).toContainText(t.empty);

	// A killed page leaves the storage as it was during the run.
	await page.evaluate((saved) => localStorage.setItem('ra:visite:v1', saved), during);
	await page.reload();
	await expect(page.locator('.notice')).toHaveText(t.crashed);
	await expect(v.heading).toHaveText(t.crashed);
	await expect(v.report).toContainText(t.crashedText);
	await expect(v.report).toHaveAttribute('aria-busy', 'false');
	await expect(v.editor).toHaveValue(endless);
	await expect(page.locator('iframe')).toHaveCount(0);

	await v.try(EXERCISES[0].solution);
	await expect(v.heading).toHaveText(t.repaired);
	await page.reload();
	await expect(page.getByText(t.resumed)).toBeVisible();
});

test('a run going on in another tab is not taken for a crash', async ({ page, context }) => {
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route(/compiler\.worker/, async (route) => {
		await held;
		await route.continue();
	});
	const a = tour(page);
	await a.open();
	await a.editor.fill(EXERCISES[0].solution);
	await a.run.click();
	await expect(a.report).toContainText(a.t.loading);

	const second = await context.newPage();
	const b = tour(second);
	await b.open();
	await expect(second.locator('.notice')).toHaveText(b.t.resumed);
	await expect(b.report).toContainText(b.t.empty);
	// The note is not its own: it stays, in case the first tab does fall.
	expect(await second.evaluate(() => localStorage.getItem('ra:visite:v1'))).toContain('"running":true');

	release();
	await expect(a.heading).toHaveText(a.t.repaired, { timeout: 30_000 });
	await second.reload();
	await expect(b.heading).toHaveText(b.t.repaired);
});

test('the note about a run is written before the compiler loads, and erased if it cannot load', async ({ page }) => {
	const { t, ...v } = tour(page);
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route(/compiler\.worker/, async (route) => {
		await held;
		await route.abort();
	});
	await v.open();
	await v.run.click();
	await expect(v.report).toContainText(t.loading);
	const saved = () => page.evaluate(() => localStorage.getItem('ra:visite:v1'));
	expect(await saved()).toContain('"running":true');
	release();
	await expect(v.report).toContainText(t.loadFailed);
	expect(await saved()).not.toContain('running');
});

test('what was repaired is shown again, until a run says otherwise', async ({ page }) => {
	const { t, ...v } = tour(page);
	const mark = page.getByRole('navigation', { name: t.steps }).getByText(t.repaired);
	await v.open();
	await v.try(EXERCISES[0].code.replace(...other.argument));
	await v.open();
	await expect(v.heading).toHaveText(t.repaired);
	await expect(v.report).toContainText('Welcome back, 42!');
	await expect(v.report).toContainText('greets “42”');
	await expect(mark).toBeVisible();

	await v.editor.fill(EXERCISES[0].code);
	await v.open();
	await expect(v.report).toContainText(t.changed);
	await v.run.click();
	await expect(v.heading).toHaveText(t.refused(1), { timeout: 30_000 });
	await expect(mark).toBeHidden();
});

test('the broken program can be restored, and the change undone', async ({ page }) => {
	const { t, ...v } = tour(page);
	await v.open();
	await v.editor.fill('mine');
	await page.getByRole('button', { name: t.reset }).click();
	await expect(v.editor).toHaveValue(EXERCISES[0].code);
	await page.getByRole('button', { name: t.undoReset }).click();
	await expect(v.editor).toHaveValue('mine');
});

test('the tour works when the browser blocks storage, and says so', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(window, 'localStorage', {
			get() {
				throw new DOMException('denied', 'SecurityError');
			}
		});
	});
	const { t, ...v } = tour(page, 'fr');
	await v.open();
	await expect(page.getByText(t.storageBlocked)).toBeVisible();
	await v.try(EXERCISES[0].solution);
	await expect(v.heading).toHaveText(t.repaired);
});

test('a compiler that cannot be loaded is said, and can be tried again', async ({ page }) => {
	const { t, ...v } = tour(page);
	await page.route(/compiler\.worker/, (route) => route.abort());
	await v.open();
	await v.try(EXERCISES[0].solution);
	await expect(v.report).toContainText(t.loadFailed);
	await expect(v.editor).toHaveValue(EXERCISES[0].solution);
	await page.unroute(/compiler\.worker/);
	await v.run.click();
	await expect(v.heading).toHaveText(t.repaired, { timeout: 30_000 });
});

test('the wait is announced while the compiler loads', async ({ page }) => {
	const { t, ...v } = tour(page);
	let release = () => {};
	const held = new Promise<void>((resolve) => (release = resolve));
	await page.route(/compiler\.worker/, async (route) => {
		await held;
		await route.continue();
	});
	await v.open();
	await v.run.click();
	await expect(v.report).toContainText(t.loading);
	await expect(page.getByRole('status')).toHaveText(t.loading);
	await expect(v.report).toContainText(t.slow, { timeout: 12_000 });
	release();
	await expect(v.report).toContainText(FIRST_ERROR.message, { timeout: 30_000 });
});

test('the whole tour can be done with the keyboard alone', async ({ page, isMobile }) => {
	test.skip(isMobile, 'no keyboard');
	const { t, ...v } = tour(page);
	await v.open(2);
	await expect(v.editor).toBeEditable();
	for (let i = 0; i < 20 && !(await v.editor.evaluate((e) => e === document.activeElement)); i++) {
		await page.keyboard.press('Tab');
	}
	await expect(v.editor).toBeFocused();
	await page.keyboard.press('Control+Enter');
	await expect(v.heading).toHaveText(t.refused(2), { timeout: 30_000 });
	await expect(page.getByRole('status')).toContainText(t.line(7));

	await page.keyboard.press('Control+Home');
	for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowDown');
	await page.keyboard.press('End');
	await page.keyboard.type('\n  phone?: string;');
	await page.keyboard.press('Control+Enter');
	await expect(v.heading).toHaveText(t.repaired);

	// Tab leaves the editor.
	await page.keyboard.press('Tab');
	await expect(v.run).toBeFocused();
	const next = page.getByRole('link', { name: t.next });
	for (let i = 0; i < 10 && !(await next.evaluate((e) => e === document.activeElement)); i++) {
		await page.keyboard.press('Tab');
	}
	await page.keyboard.press('Enter');
	await expect(page.getByRole('heading', { name: t.exercises.partial.title })).toBeFocused();
});

test.describe('without JavaScript', () => {
	test.use({ javaScriptEnabled: false });
	test('the three programs and their tasks can be read', async ({ page }) => {
		const { t, ...v } = tour(page, 'fr');
		await v.open();
		for (const [i, { id, code }] of EXERCISES.entries()) {
			if (i) await page.getByRole('navigation', { name: t.steps }).getByRole('link').nth(i).click();
			await expect(page.getByRole('heading', { name: t.exercises[id].title })).toBeVisible();
			await expect(v.editor).toHaveValue(code);
		}
		await expect(page.locator('noscript p')).toHaveText(t.noScript);
		await expect(page.locator('noscript p')).toBeVisible();
		await expect(v.run).toBeDisabled();
		await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
	});
});

for (const width of [360, 390, 1440]) {
	for (const colorScheme of ['dark', 'light'] as const) {
		test(`${width} px, ${colorScheme}: readable, and nothing overflows`, async ({ page }) => {
			test.slow();
			await page.setViewportSize({ width, height: 800 });
			await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
			const { t, ...v } = tour(page, 'fr');
			const check = async () => {
				const size = await page.evaluate(() => {
					const editor = document.querySelector('textarea')!;
					const copy = document.querySelector('.copy')!;
					return {
						page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
						hidden: editor.scrollHeight - editor.clientHeight,
						copy: Math.abs(copy.getBoundingClientRect().height - editor.scrollHeight)
					};
				});
				expect(size.page).toBe(0);
				expect(size.hidden).toBeLessThanOrEqual(1);
				expect(size.copy).toBeLessThanOrEqual(1);
				const { violations } = await new AxeBuilder({ page })
					.options({
						runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
						rules: { 'label-content-name-mismatch': { enabled: true } }
					})
					.exclude('iframe')
					.analyze();
				expect(violations.map((x) => `${x.id}: ${x.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
			};

			for (const [i, { id, code, solution }] of EXERCISES.entries()) {
				await v.open(i + 1);
				await expect(v.run).toBeEnabled();
				await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme);
				await check();
				await v.try(code);
				await check();
				await v.try(byHand[id]);
				await expect(v.heading).toHaveText(t.notYet);
				await check();
				await v.try(solution);
				await expect(v.heading).toHaveText(t.repaired);
				await check();
			}
		});
	}
}
