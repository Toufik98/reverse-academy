import { runInNewContext } from 'node:vm';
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

function programScript(js: string, maxOutput: number): string {
	const { before, after } = programParts(maxOutput);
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
		addEventListener() {},
		setTimeout() {}
	};
	runInNewContext(programScript(js, MAX_OUTPUT), { self }, { timeout: 1000 });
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

describe('program output', () => {
	it('stops at the limit', () => {
		const { js } = checker.check(`while (true) console.log('0123456789');`);
		const seen: { type: string; text?: string }[] = [];
		const self = { postMessage: (m: never) => seen.push(m), addEventListener() {}, setTimeout() {} };
		runInNewContext(programScript(js, 100), { self }, { timeout: 1000 });
		expect(seen.filter((m) => m.type === 'output').map((m) => m.text).join('')).toHaveLength(100);
		expect(seen.filter((m) => m.type === 'limit')).toHaveLength(1);
	});

	it('prints objects in a readable way', () => {
		const { js } = checker.check(`console.log({ a: [1, 'b'] }, undefined, null, 3);`);
		let text = '';
		const self = { postMessage: (m: { text?: string }) => (text += m.text ?? ''), addEventListener() {}, setTimeout() {} };
		runInNewContext(programScript(js, 100), { self });
		expect(text).toBe('{"a":[1,"b"]} undefined null 3\n');
	});
});
