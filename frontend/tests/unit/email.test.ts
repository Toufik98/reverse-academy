import { afterEach, describe, expect, it, vi } from 'vitest';

const message = { to: 'zoe@example.com', subject: 'Hello', html: '<p>Hi</p>' };

/** The module reads its settings once, when it is loaded. */
async function send(settings: Record<string, string>) {
	vi.resetModules();
	const all = { EMAIL_PROVIDER: '', RESEND_API_KEY: '', EMAIL_FROM: '', ...settings };
	for (const [name, value] of Object.entries(all)) vi.stubEnv(name, value);
	const fetch = vi.fn(async () => Response.json({ id: '1' }));
	vi.stubGlobal('fetch', fetch);
	const logs = (['log', 'info', 'warn', 'error'] as const).map((level) => vi.spyOn(console, level));
	const { sendEmail } = await import('$lib/server/email');
	const result = await sendEmail(message);
	for (const log of logs) expect(log).not.toHaveBeenCalled();
	return { result, fetch };
}

afterEach(() => {
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('sendEmail', () => {
	it.each([
		['no key', { EMAIL_FROM: 'site@example.com' }],
		['no sender', { RESEND_API_KEY: 'key' }],
		['a provider that does not exist', { EMAIL_PROVIDER: 'smtp', RESEND_API_KEY: 'key', EMAIL_FROM: 'site@example.com' }]
	])('sends nothing, says so and logs nothing: %s', async (_name, settings) => {
		const { result, fetch } = await send(settings);
		expect(result.success).toBe(false);
		expect(fetch).not.toHaveBeenCalled();
	});

	it('sends from the configured address', async () => {
		const { result, fetch } = await send({ RESEND_API_KEY: 'key', EMAIL_FROM: 'site@example.com' });
		expect(result).toEqual({ success: true, id: '1' });
		const [, request] = fetch.mock.calls[0] as unknown as [string, RequestInit];
		expect(JSON.parse(String(request.body))).toMatchObject({ from: 'site@example.com', to: message.to });
	});
});
