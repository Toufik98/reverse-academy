import type TS from 'typescript';
import type { Exercise } from './exercises';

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
	/** The same program with other data; null when that data is no longer in the code. */
	replay: string | null;
}

/** What the checker needs to know of an exercise. */
export type Checks = Pick<Exercise, 'controls' | 'replay' | 'uses'>;

export interface Checker {
	check(code: string, checks?: Checks): CheckResult;
}

/** Printed by the replay when the function of the exercise is entered. */
export const CALLED = '\u0001';
/** Printed by the replay between the program and the lines added to it. */
export const PROBE = '\u0002';

const MAIN = 'main.ts';

export function createChecker(ts: typeof TS, libs: Record<string, string>): Checker {
	const options: TS.CompilerOptions = {
		target: ts.ScriptTarget.ES2022,
		module: ts.ModuleKind.CommonJS,
		lib: ['lib.es2022.d.ts'],
		types: [],
		strict: true
	};
	/**
	 * Calls `__tick` on every turn of a loop and in every function, so that a program which never ends
	 * stops by itself. Browsers let a busy worker run for up to two seconds after `terminate()`: long
	 * enough to fill the memory of a phone.
	 */
	const guard: TS.TransformerFactory<TS.SourceFile> = (context) => {
		const { factory } = context;
		const call = () => factory.createCallExpression(factory.createIdentifier('__tick'), undefined, []);
		const block = (body: TS.Statement) =>
			factory.createBlock(
				[factory.createExpressionStatement(call()), ...(ts.isBlock(body) ? body.statements : [body])],
				true
			);
		const visit = (node: TS.Node): TS.Node => {
			const seen = ts.visitEachChild(node, visit, context);
			if (ts.isWhileStatement(seen)) {
				return factory.updateWhileStatement(seen, seen.expression, block(seen.statement));
			}
			if (ts.isDoStatement(seen)) {
				return factory.updateDoStatement(seen, block(seen.statement), seen.expression);
			}
			if (ts.isForStatement(seen)) {
				const { initializer, condition, incrementor, statement } = seen;
				return factory.updateForStatement(seen, initializer, condition, incrementor, block(statement));
			}
			if (ts.isForInStatement(seen)) {
				return factory.updateForInStatement(seen, seen.initializer, seen.expression, block(seen.statement));
			}
			if (ts.isForOfStatement(seen)) {
				const { awaitModifier, initializer, expression, statement } = seen;
				return factory.updateForOfStatement(seen, awaitModifier, initializer, expression, block(statement));
			}
			if (ts.isArrowFunction(seen)) {
				const { modifiers, typeParameters, parameters, type, equalsGreaterThanToken, body } = seen;
				const next = ts.isBlock(body)
					? block(body)
					: factory.createParenthesizedExpression(factory.createComma(call(), body));
				return factory.updateArrowFunction(
					seen, modifiers, typeParameters, parameters, type, equalsGreaterThanToken, next
				);
			}
			if (
				ts.isFunctionDeclaration(seen) ||
				ts.isFunctionExpression(seen) ||
				ts.isMethodDeclaration(seen) ||
				ts.isAccessor(seen)
			) {
				const { body } = seen;
				return ts.visitEachChild(seen, (child) => (child === body ? block(body!) : child), context);
			}
			return seen;
		};
		return (file) => ts.visitNode(file, visit, ts.isSourceFile);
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
				program.emit(main, undefined, undefined, undefined, { after: [guard] });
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

	/** What can surround a value without changing it: `(…)`, `… as T`, `… satisfies T`. */
	const isWrapper = (
		node: TS.Node
	): node is TS.ParenthesizedExpression | TS.AsExpression | TS.SatisfiesExpression =>
		ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node);

	/** `const a = 'Alice'`, `{ name: 'Alice' }`: what a literal is the value of. */
	function owner(literal: TS.Node): TS.Node {
		let node = literal.parent;
		while (isWrapper(node)) node = node.parent;
		return node;
	}

	function bodyOf(node: TS.Node, name: string): TS.ConciseBody | undefined {
		if (ts.isFunctionDeclaration(node) && node.name?.text === name) return node.body;
		if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name) {
			let value = node.initializer;
			while (value && isWrapper(value)) value = value.expression;
			if (value && (ts.isArrowFunction(value) || ts.isFunctionExpression(value))) return value.body;
		}
		return undefined;
	}

	/** Rewrites the data where it is declared, and nowhere else: a copy written by hand stays as it is. */
	function replayOf(code: string, main: TS.SourceFile, { replay, uses }: Checks): string | null {
		const edits: { from: number; to: number; text: string }[] = [];
		const nodes: TS.Node[] = [];
		const collect = (node: TS.Node) => {
			nodes.push(node);
			ts.forEachChild(node, collect);
		};
		collect(main);

		for (const { field, from, to } of replay.data) {
			const literals = nodes.filter((node) =>
				typeof from === 'number'
					? ts.isNumericLiteral(node) && Number(node.text) === from
					: ts.isStringLiteralLike(node) && node.text === from
			);
			const fields = literals.filter((literal) => {
				const parent = owner(literal);
				if (!ts.isPropertyAssignment(parent)) return false;
				const { name } = parent;
				return (ts.isIdentifier(name) || ts.isStringLiteralLike(name)) && name.text === field;
			});
			const places = fields.length
				? fields
				: literals.filter((literal) => ts.isVariableDeclaration(owner(literal)));
			if (!places.length) return null;
			for (const place of places) {
				edits.push({ from: place.getStart(main), to: place.end, text: JSON.stringify(to) });
			}
		}

		const called = `console.log(${JSON.stringify(CALLED)})`;
		for (const node of nodes) {
			const body = bodyOf(node, uses);
			if (!body) continue;
			const start = body.getStart(main);
			if (ts.isBlock(body)) {
				edits.push({ from: start + 1, to: start + 1, text: ` ${called}; ` });
			} else {
				edits.push({ from: start, to: start, text: `(${called}, ` });
				edits.push({ from: body.end, to: body.end, text: ')' });
			}
		}

		let text = code;
		for (const edit of edits.sort((a, b) => b.from - a.from)) {
			text = text.slice(0, edit.from) + edit.text + text.slice(edit.to);
		}
		// Called by program-prelude.js once the program is over, pending promises included.
		text += `\n;exports.__probe = () => { console.log(${JSON.stringify(PROBE)}); ${replay.probe?.code ?? ''} };`;
		// The program itself was already checked: only its types have to go.
		return ts.transpileModule(text, { compilerOptions: options, transformers: { after: [guard] } })
			.outputText;
	}

	return {
		check(code, checks) {
			const own = compile(code);
			const errors = own.errors.map((error) => describe(own.main, error));
			if (errors.length) return { errors, controls: [], js: '', replay: null };
			const js = own.emit();
			if (!checks) return { errors, controls: [], js, replay: null };

			// Each control sits in its own block, after the learner's code.
			let text = `${code}\n`;
			const zones = checks.controls.map(({ id, code: line }) => {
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
				js,
				replay: replayOf(code, own.main, checks)
			};
		}
	};
}
