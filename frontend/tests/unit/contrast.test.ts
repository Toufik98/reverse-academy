import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../../src/design/tokens.css', import.meta.url), 'utf8');

function tokens(theme: 'dark' | 'light'): Record<string, string> {
	const block = css.slice(css.indexOf(`:root[data-theme='${theme}']`)).split('}')[0];
	return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6,8})/g)].map((m) => [m[1], m[2]]));
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** A see-through colour laid over an opaque one. */
function over(top: string, under: string): number[] {
	const alpha = top.length > 7 ? parseInt(top.slice(7), 16) / 255 : 1;
	return channels(top).map((c, i) => c * alpha + channels(under)[i] * (1 - alpha));
}

function luminance(rgb: number[]): number {
	const [r, g, b] = rgb.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: number[], b: number[]): number {
	const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (high + 0.05) / (low + 0.05);
}

describe.each(['dark', 'light'] as const)('contrast, %s', (theme) => {
	const t = tokens(theme);
	const grounds = { code: channels(t['code-bg']), 'line in error': over(t['error-muted'], t['code-bg']) };
	const inks = ['code-keyword', 'code-string', 'code-function', 'code-comment', 'code-type', 'text-primary', 'text-tertiary', 'error'];

	it.each(Object.entries(grounds).flatMap(([name, rgb]) => inks.map((ink) => [ink, name, rgb] as const)))(
		'%s on %s',
		(ink, _name, ground) => {
			expect(ratio(channels(t[ink]), ground)).toBeGreaterThanOrEqual(4.5);
		}
	);

	it.each(['surface-0', 'surface-1'])('green words on %s', (surface) => {
		expect(ratio(channels(t.success), channels(t[surface]))).toBeGreaterThanOrEqual(4.5);
	});
});
