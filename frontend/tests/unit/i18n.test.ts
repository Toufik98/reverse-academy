import { describe, expect, it } from 'vitest';
import { detectLocale, switchLocale } from '$lib/i18n';

describe('switchLocale', () => {
	const base = '/projects/reverse-academy';
	it.each([
		['/en', '', '/fr'],
		['/en/visite', '?n=2', '/fr/visite?n=2'],
		['/en/english', '', '/fr/english']
	])('%s%s', (path, search, expected) => {
		expect(switchLocale({ pathname: base + path, search }, base, 'fr')).toBe(base + expected);
		expect(switchLocale({ pathname: path, search }, '', 'fr')).toBe(expected);
	});
});

describe('detectLocale', () => {
	it('follows the cookie, then the browser, then English', () => {
		expect(detectLocale('en', 'fr')).toBe('fr');
		expect(detectLocale('de, fr;q=0.8, en;q=0.5')).toBe('fr');
		expect(detectLocale('de')).toBe('en');
	});
});
