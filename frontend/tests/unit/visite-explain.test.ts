import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { createChecker } from '$lib/visite/checker';
import { COPY } from '$lib/visite/copy';
import { mismatch } from '$lib/visite/explain';
import { LIBS } from '$lib/visite/libs';

const checker = createChecker(ts, LIBS);

/** Every sentence comes from a message of the installed compiler, not from a copy of it. */
const cases: [string, number, string][] = [
	[`const a: string = 1;`, 2322, '`string`'],
	[`(1).nope;`, 2339, '`nope`'],
	[`interface A { address: string } const a = {} as A; a.adress;`, 2551, '`address`'],
	[`const user = 1; console.log(usr);`, 2552, '`user`'],
	[`zzz;`, 2304, '`zzz`'],
	[`function f(a: number) {} f(1, 2);`, 2554, '2'],
	[`let a: string | undefined = [''].pop(); a.trim();`, 18048, ''],
	[`function f(a) {}`, 7006, '`a`'],
	[`let a: Partial;`, 2314, '`Partial<User>`'],
	[`interface A { b: string } const a: A = {};`, 2741, '`b`'],
	[`interface A { b: string; c: string } const a: A = {};`, 2739, '`b`, `c`'],
	[`interface A { b?: string } const a: A = { x: 1 };`, 2353, '`x`'],
	[`interface A { address?: string } const a: A = { adress: '' };`, 2561, '`address`'],
	[`const a = await Promise.resolve(1);`, 1375, '`async`'],
	[`export {}; const a = await Promise.resolve(1);`, 1378, '`async`'],
	[`function f() { await null; }`, 1308, '`async`'],
	[`const a = (;`, 1109, '']
];

describe.each(['en', 'fr'] as const)('explanations, %s', (locale) => {
	it.each(cases)('%s', (code, number, quoted) => {
		const [error] = checker.check(code).errors;
		expect(error.code).toBe(number);
		const text = COPY[locale].explain(error);
		expect(text).not.toBe(COPY[locale].explainOther);
		expect(text).toContain(quoted);
	});
});

it('separates the expected type from the received one', () => {
	const [error] = checker.check(`const a: string = 1;`).errors;
	expect(mismatch(error)).toEqual({ expected: 'string', received: 'number' });
});
