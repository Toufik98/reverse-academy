import type TS from 'typescript';
import type { Control } from './exercises';

export interface CodeError {
	/** Both start at 1, like the editor. */
	line: number;
	column: number;
	length: number;
	code: number;
	message: string;
}

export interface ControlResult {
	id: string;
	/** Error codes raised by the added line; empty when it compiles. */
	errors: number[];
}

export interface CheckResult {
	errors: CodeError[];
	controls: ControlResult[];
	/** Empty when the program does not compile. */
	js: string;
}

export interface Checker {
	check(code: string, controls: readonly Control[]): CheckResult;
}

const MAIN = 'main.ts';

export function createChecker(ts: typeof TS, libs: Record<string, string>): Checker {
	const options: TS.CompilerOptions = {
		target: ts.ScriptTarget.ES2022,
		module: ts.ModuleKind.CommonJS,
		lib: ['lib.es2022.d.ts'],
		types: [],
		strict: true
	};
	const libFiles = new Map<string, TS.SourceFile>();

	function parse(code: string): TS.SourceFile {
		const file = ts.createSourceFile(MAIN, code, ts.ScriptTarget.ES2022, true);
		// "@ts-ignore" and "@ts-nocheck" would hide the very error to repair.
		const comments = file as { commentDirectives?: unknown; checkJsDirective?: unknown };
		comments.commentDirectives = undefined;
		comments.checkJsDirective = undefined;
		return file;
	}

	function compile(code: string) {
		const main = parse(code);
		let js = '';
		const program = ts.createProgram(['lib.console.d.ts', MAIN], options, {
			getSourceFile(name) {
				if (name === MAIN) return main;
				const base = name.slice(name.lastIndexOf('/') + 1);
				if (!(base in libs)) return undefined;
				let file = libFiles.get(base);
				if (!file) {
					file = ts.createSourceFile(name, libs[base], ts.ScriptTarget.ES2022);
					libFiles.set(base, file);
				}
				return file;
			},
			getDefaultLibFileName: () => 'lib.es2022.d.ts',
			getDefaultLibLocation: () => '',
			writeFile: (_name, text) => {
				js = text;
			},
			getCurrentDirectory: () => '',
			getCanonicalFileName: (name) => name,
			useCaseSensitiveFileNames: () => true,
			getNewLine: () => '\n',
			fileExists: (name) => name === MAIN || name in libs,
			readFile: (name) => (name === MAIN ? code : libs[name])
		});
		const syntax = program.getSyntacticDiagnostics(main);
		const errors = syntax.length ? syntax : program.getSemanticDiagnostics(main);
		return {
			main,
			errors,
			emit() {
				program.emit(main);
				return js;
			}
		};
	}

	function describe(main: TS.SourceFile, error: TS.Diagnostic): CodeError {
		const start = error.start ?? 0;
		const { line, character } = main.getLineAndCharacterOfPosition(start);
		return {
			line: line + 1,
			column: character + 1,
			length: error.length ?? 1,
			code: error.code,
			message: ts.flattenDiagnosticMessageText(error.messageText, '\n')
		};
	}

	return {
		check(code, controls) {
			const own = compile(code);
			const errors = own.errors.map((error) => describe(own.main, error));
			if (errors.length) return { errors, controls: [], js: '' };

			// Each control sits in its own block, after the learner's code.
			let text = `${code}\n`;
			const zones = controls.map(({ id, code: line }) => {
				const from = text.length;
				text += `{ ${line} }\n`;
				return { id, from, to: text.length };
			});
			const found = zones.length ? compile(text).errors : [];
			return {
				errors,
				controls: zones.map(({ id, from, to }) => ({
					id,
					errors: found
						.filter(({ start = -1 }) => start >= from && start < to)
						.map((error) => error.code)
				})),
				js: own.emit()
			};
		}
	};
}
