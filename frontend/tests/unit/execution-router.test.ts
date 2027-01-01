import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeCode } from '$engine/execution-router';

/** Not used by any page today: the tour runs code in $lib/visite/sandbox. */
afterEach(() => {
	vi.unstubAllGlobals();
});

describe('executeCode, languages that need a server', () => {
	it('says that the server cannot be reached', async () => {
		vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
		const result = await executeCode('fn main() {}', 'rust');
		expect(result).toMatchObject({ success: false, tier: 'backend' });
		expect(result.error).toContain('offline');
	});

	it('says that there are too many requests', async () => {
		vi.stubGlobal('fetch', async () => new Response('', { status: 429 }));
		expect((await executeCode('', 'go')).error).toMatch(/rate limit/i);
	});
});
