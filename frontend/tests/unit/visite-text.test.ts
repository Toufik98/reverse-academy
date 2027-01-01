import { describe, expect, it } from 'vitest';
import { EXERCISES } from '$lib/visite/exercises';
import { frenchSpaces } from '$lib/visite/french-spaces';
import { highlight } from '$lib/visite/highlight';

describe('highlight', () => {
	it.each(EXERCISES.map((e) => [e.id, e.code]))('keeps every character of %s', (_id, code) => {
		const lines = highlight(code, [{ line: 1, column: 3, length: 9 }]);
		expect(lines.map((line) => line.map((p) => p.text).join('')).join('\n')).toBe(code);
	});

	it('marks the characters of the error, across pieces', () => {
		const [line] = highlight(`f(user.id, 'x');`, [{ line: 1, column: 3, length: 7 }]);
		expect(line.filter((p) => p.marked).map((p) => p.text).join('')).toBe('user.id');
	});

	it('ignores a mark outside the code', () => {
		expect(highlight('a', [{ line: 9, column: 1, length: 1 }])).toHaveLength(1);
	});
});

describe('French spaces', () => {
	it('changes the text but not the code', () => {
		const { a, b } = frenchSpaces({ a: 'Oui : « `x ? 1 : 2` » 10 000', b: (n: number) => `${n} ?` });
		expect(a).toBe('Oui\u00a0: «\u00a0`x ? 1 : 2`\u00a0» 10\u00a0000');
		expect(b(3)).toBe('3\u00a0?');
	});
});
