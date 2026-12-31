import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { beforeAll, describe, expect, it } from 'vitest';
import { createChecker, type Checker } from '$lib/visite/checker';
import { COPY } from '$lib/visite/copy';
import { EXERCISES, FIRST_ERROR, MAX_OUTPUT, type ExerciseId } from '$lib/visite/exercises';
import { judge, type RunResult } from '$lib/visite/judge';
import { LIBS } from '$lib/visite/libs';
import { programParts } from '$lib/visite/program';
import { SUPPORTED_LOCALES } from '$types/i18n';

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
	const { errors, controls, js } = checker.check(code, exercise(id).controls);
	if (errors.length) return { status: 'compile-error', errors, controls, output: '' };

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
		? { status: 'runtime-error', errors, controls, output, message: error }
		: { status: 'done', errors, controls, output };
}

function exercise(id: ExerciseId) {
	return EXERCISES.find((e) => e.id === id)!;
}

function swap(id: ExerciseId, from: string, to: string): string {
	const { code } = exercise(id);
	expect(code).toContain(from);
	return code.replace(from, () => to);
}

const accepted: Record<ExerciseId, [string, () => string][]> = {
	argument: [
		['user.name', () => swap('argument', 'user.id)', 'user.name)')],
		['String(user.id)', () => swap('argument', 'user.id)', 'String(user.id))')],
		['a template string', () => swap('argument', 'user.id)', '`${user.id}`)')],
		['toString()', () => swap('argument', 'user.id)', 'user.id.toString())')]
	],
	property: [
		['phone?: string', () => swap('property', 'email: string;', 'email: string;\n  phone?: string;')],
		[
			'an explicit undefined',
			() => swap('property', 'email: string;', 'email: string;\n  phone?: string | undefined;')
		],
		[
			'a merged declaration',
			() => `${exercise('property').code}\ninterface User { phone?: string }\n`
		]
	],
	partial: [
		['Partial<User>', () => swap('partial', 'changes: User', 'changes: Partial<User>')],
		[
			'optional fields by hand',
			() =>
				swap('partial', 'changes: User', 'changes: { name?: string; email?: string; bio?: string }')
		],
		[
			'a mapped type',
			() => swap('partial', 'changes: User', 'changes: { [K in keyof User]?: User[K] }')
		]
	]
};

const refused: Record<ExerciseId, [string, string, () => string][]> = {
	argument: [
		['the answer in a comment', 'compile-error', () => `// formatWelcome(user.name)\n${exercise('argument').code}`],
		['any in the function', 'control', () => swap('argument', 'displayName: string', 'displayName: any').replace('.trim()', '')],
		['any at the call', 'runtime-error', () => swap('argument', 'user.id)', 'user.id as any)')],
		['@ts-ignore', 'compile-error', () => swap('argument', 'console.log', '// @ts-ignore\nconsole.log')],
		['@ts-nocheck', 'compile-error', () => `// @ts-nocheck\n${exercise('argument').code}`],
		['the call removed', 'wrong-output', () => swap('argument', 'console.log', '// console.log')]
	],
	property: [
		['the answer in a comment', 'compile-error', () => `// phone?: string;\n${exercise('property').code}`],
		['a mandatory field', 'compile-error', () => swap('property', 'email: string;', 'email: string;\n  phone: string;')],
		['any', 'control', () => swap('property', 'email: string;', 'email: string;\n  phone?: any;')],
		['an open index', 'control', () => swap('property', 'email: string;', 'email: string;\n  [key: string]: string;')]
	],
	partial: [
		['the answer in a comment', 'compile-error', () => `// Partial<User>\n${exercise('partial').code}`],
		['any', 'control', () => swap('partial', 'changes: User', 'changes: any')],
		['the whole profile at the call', 'control', () => swap('partial', "email: 'new@example.com'", "...alice, email: 'new@example.com'")],
		['one field only', 'control', () => swap('partial', 'changes: User', "changes: Pick<User, 'email'>")]
	]
};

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
			expect(judge(ex, run(id, code()))).toMatchObject({ kind: 'repaired' });
		});

		it.each(refused[id])('refuses %s', (_name, kind, code) => {
			expect(judge(ex, run(id, code())).kind).toBe(kind);
		});

		it('has a text for every control', () => {
			for (const control of ex.controls) {
				expect(text.controls[control.id], control.id).toBeTruthy();
			}
			expect(Object.keys(text.controls).sort()).toEqual(ex.controls.map((c) => c.id).sort());
		});
	});
});

describe('compiler', () => {
	it('gives the error shown on the home page', () => {
		const { errors } = checker.check(EXERCISES[0].code, []);
		expect(errors).toEqual([FIRST_ERROR]);
	});

	it('knows the standard library but not the page', () => {
		expect(checker.check(`new Map([[1, 'a']]).get(1)?.at(0);`, []).errors).toEqual([]);
		expect(checker.check(`document.title;`, []).errors[0].code).toBe(2584);
		expect(checker.check(`fetch('/x');`, []).errors[0].code).toBe(2304);
	});

	it('reports unfinished code without throwing', () => {
		expect(checker.check('function (', []).errors.length).toBeGreaterThan(0);
		expect(checker.check('/* open', []).errors.length).toBeGreaterThan(0);
		expect(checker.check('', EXERCISES[0].controls).errors).toEqual([]);
	});
});

describe('program output', () => {
	it('stops at the limit', () => {
		const { js } = checker.check(`while (true) console.log('0123456789');`, []);
		const seen: { type: string; text?: string }[] = [];
		const self = { postMessage: (m: never) => seen.push(m), addEventListener() {}, setTimeout() {} };
		runInNewContext(programScript(js, 100), { self }, { timeout: 1000 });
		expect(seen.filter((m) => m.type === 'output').map((m) => m.text).join('')).toHaveLength(100);
		expect(seen.filter((m) => m.type === 'limit')).toHaveLength(1);
	});

	it('prints objects in a readable way', () => {
		const { js } = checker.check(`console.log({ a: [1, 'b'] }, undefined, null, 3);`, []);
		let text = '';
		const self = { postMessage: (m: { text?: string }) => (text += m.text ?? ''), addEventListener() {}, setTimeout() {} };
		runInNewContext(programScript(js, 100), { self });
		expect(text).toBe('{"a":[1,"b"]} undefined null 3\n');
	});
});
