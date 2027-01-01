import { createContext, runInContext, runInNewContext } from 'node:vm';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import { createChecker, type Checker } from '$lib/visite/checker';
import { controlText, COPY } from '$lib/visite/copy';
import { EXERCISES, FIRST_ERROR, MAX_OUTPUT, type ExerciseId } from '$lib/visite/exercises';
import { judge, type Execution, type RunResult } from '$lib/visite/judge';
import { LIBS } from '$lib/visite/libs';
import { programParts } from '$lib/visite/program';
import { SUPPORTED_LOCALES } from '$types/i18n';
import { accepted, refused } from '../visite-answers';

let checker: Checker;
beforeAll(() => {
	checker = createChecker(ts, LIBS);
});

function programScript(js: string, maxOutput: number, limit = 1000): string {
	const { before, after } = programParts(maxOutput, limit);
	return before + js + after;
}

/** Same chain as the page: real checker, real program script, real judge. */
function run(id: ExerciseId, code: string): RunResult {
	const { errors, controls, js, replay } = checker.check(code, exercise(id));
	if (errors.length) return { status: 'compile-error', errors, controls, output: '' };
	const first = execute(js);
	const again = first.status === 'done' && replay !== null ? execute(replay) : null;
	return { ...first, errors, controls, replay: again };
}

function execute(js: string): Execution {
	let output = '';
	let error: string | undefined;
	const self = {
		postMessage(m: { type: string; text?: string; message?: string }) {
			if (m.type === 'output') output += m.text;
			if (m.type === 'error') error = m.message;
		},
		addEventListener: (_type: string, listener: (event: object) => void) => (report = listener),
		setTimeout: (callback: () => void) => tasks.push(callback),
		// The witness of program-prelude.js. Real failures are tried in browsers: visite.spec.ts.
		Promise: { reject: (reason: object) => tasks.push(() => report({ reason, preventDefault() {} })) }
	};
	const tasks: (() => void)[] = [];
	let report: (event: object) => void = () => {};
	// As in a browser: one task at a time, and every pending promise after each.
	const page = createContext({ self, task: () => {} }, { microtaskMode: 'afterEvaluate' });
	runInContext(programScript(js, MAX_OUTPUT), page, { timeout: 1000 });
	for (const task of tasks) {
		page.task = task;
		runInContext('task()', page, { timeout: 1000 });
	}
	return error
		? { status: 'runtime-error', output, message: error }
		: { status: 'done', output };
}

function exercise(id: ExerciseId) {
	return EXERCISES.find((e) => e.id === id)!;
}

describe.each(SUPPORTED_LOCALES)('guided tour, %s', (locale) => {
	describe.each(EXERCISES.map((e) => [e.id, e] as const))('%s', (id, ex) => {
		const text = COPY[locale].exercises[id];

		it('refuses the program shown first and explains the error', () => {
			const verdict = judge(ex, run(id, ex.code));
			expect(verdict.kind).toBe('compile-error');
			const { explain } = COPY[locale];
			for (const error of run(id, ex.code).errors) {
				expect(explain(error)).not.toBe(COPY[locale].explainOther);
				expect(explain(error).length).toBeGreaterThan(20);
			}
		});

		it('accepts the repair offered as a solution', () => {
			expect(ex.solution).not.toBe(ex.code);
			expect(judge(ex, run(id, ex.solution)).kind).toBe('repaired');
		});

		it.each(accepted[id])('accepts %s', (_name, code) => {
			expect(judge(ex, run(id, code))).toMatchObject({ kind: 'repaired' });
		});

		it.each(refused[id])('refuses %s', (_name, expected, code) => {
			const verdict = judge(ex, run(id, code));
			expect(verdict.kind + (verdict.kind === 'control' ? `: ${verdict.control}` : '')).toBe(expected);
		});

		it('has a text for every control', () => {
			const own = [...ex.controls.map((c) => c.id), ...(ex.replay.probe ? ['other-change'] : [])];
			expect(Object.keys(text.controls).sort()).toEqual(own.sort());
			for (const control of [...own, 'other-data', 'no-call', 'data', 'renamed']) {
				expect(controlText(COPY[locale], id, control), control).toMatch(/^[^{}]{20,}$/);
			}
		});
	});
});

describe('compiler', () => {
	it('gives the error shown on the home page', () => {
		const { errors } = checker.check(EXERCISES[0].code);
		expect(errors).toEqual([FIRST_ERROR]);
	});

	it('knows the standard library but not the page', () => {
		expect(checker.check(`new Map([[1, 'a']]).get(1)?.at(0);`).errors).toEqual([]);
		expect(checker.check(`document.title;`).errors[0].code).toBe(2584);
		expect(checker.check(`fetch('/x');`).errors[0].code).toBe(2304);
	});

	it('reports unfinished code without throwing', () => {
		expect(checker.check('function (').errors.length).toBeGreaterThan(0);
		expect(checker.check('/* open').errors.length).toBeGreaterThan(0);
		expect(checker.check('', EXERCISES[0]).errors).toEqual([]);
	});
});

describe('a program that never ends', () => {
	// Browsers let a busy worker run for a while after terminate(): the program must stop by itself.
	it.each([
		['while', 'while (true) {}'],
		['while, without a block', 'let i = 0; while (true) i++;'],
		['do', 'do {} while (true);'],
		['for', 'for (;;) {}'],
		['for of', 'function* all() { while (true) yield 1; } for (const x of all()) {}'],
		['errors caught inside', 'while (true) { try { JSON.parse("{"); } catch {} }'],
		['errors caught around', 'while (true) { try { while (true) {} } catch {} }'],
		['a loop in an arrow function', 'const spin = () => { while (true) {} }; spin();'],
		['calls without a loop', 'const f = (n: number): number => n < 2 ? n : f(n - 1) + f(n - 2); f(60);'],
		['calls, with types to remove', 'function f(n: number): number { const m = n as number; return m < 2 ? m : f(m - 1) + f(m - 2); } f(60);'],
		['methods', 'const o = { f(n: number): number { return n < 2 ? n : this.f(n - 1) + this.f(n - 2) as number; } }; o.f(60);'],
		['a list that grows during its own reading', 'const a = [1]; for (const x of a) a.push(x);']
	])('stops by itself: %s', (_name, code) => {
		const { js, errors } = checker.check(code);
		expect(errors).toEqual([]);
		const seen: string[] = [];
		const self = { postMessage: (m: { type: string }) => seen.push(m.type), addEventListener() {}, setTimeout() {}, Promise };
		runInNewContext(programScript(js, 100, 50), { self }, { timeout: 1500 });
		expect(seen[0]).toBe('timeout');
	});

	it('stops the replay too, and leaves ordinary loops alone', () => {
		expect(checker.check(EXERCISES[2].solution, EXERCISES[2]).replay).toContain('__tick()');
		const { js } = checker.check('let n = 0; for (let i = 0; i < 5; i++) if (i % 2) n += i; else continue; console.log(n);');
		let text = '';
		const self = { postMessage: (m: { text?: string }) => (text += m.text ?? ''), addEventListener() {}, setTimeout() {}, Promise };
		runInNewContext(programScript(js, 100), { self });
		expect(text).toBe('4\n');
	});
});

describe('a promise that fails', () => {
	it.each([['an error', new Error('boom'), 'Error: boom'], ['no reason', undefined, 'undefined']])(
		'is reported with its own reason: %s',
		(_name, reason, message) => {
			const seen: { type: string; message?: string }[] = [];
			let report: (event: object) => void = () => {};
			const self = {
				postMessage: (m: never) => seen.push(m),
				addEventListener: (_type: string, listener: typeof report) => (report = listener),
				setTimeout() {},
				Promise
			};
			runInNewContext(programScript('', 100), { self });
			report({ reason, preventDefault() {} });
			expect(seen).toEqual([{ type: 'error', message }]);
		}
	);

	it('has two tasks to be reported, after the program and after the control', () => {
		const seen: string[] = [];
		const tasks: (() => void)[] = [];
		const self = {
			postMessage: (m: { type: string }) => seen.push(m.type),
			addEventListener() {},
			setTimeout: (task: () => void) => tasks.push(task)
		};
		runInNewContext(programScript('exports.__probe = () => console.log("control");', 100), { self });
		const turns: string[] = [];
		while (tasks.length) {
			tasks.shift()!();
			turns.push(seen.at(-1) ?? '');
		}
		expect(turns).toEqual(['', 'output', 'output', 'done']);
	});
});

describe('program output', () => {
	it('stops at the limit', () => {
		const { js } = checker.check(`while (true) console.log('0123456789');`);
		const seen: { type: string; text?: string }[] = [];
		const self = { postMessage: (m: never) => seen.push(m), addEventListener() {}, setTimeout() {}, Promise };
		runInNewContext(programScript(js, 100), { self }, { timeout: 1000 });
		expect(seen.filter((m) => m.type === 'output').map((m) => m.text).join('')).toHaveLength(100);
		expect(seen.filter((m) => m.type === 'limit')).toHaveLength(1);
	});

	it('prints objects in a readable way', () => {
		const { js } = checker.check(`console.log({ a: [1, 'b'] }, undefined, null, 3);`);
		let text = '';
		const self = { postMessage: (m: { text?: string }) => (text += m.text ?? ''), addEventListener() {}, setTimeout() {}, Promise };
		runInNewContext(programScript(js, 100), { self });
		expect(text).toBe('{"a":[1,"b"]} undefined null 3\n');
	});
});
