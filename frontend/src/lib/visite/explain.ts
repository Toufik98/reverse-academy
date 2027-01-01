import type { CodeError } from './checker';

/** One sentence per family of compiler errors, filled with the names it quotes. */
export interface Explanations {
	missing: (type: string, fields: string) => string;
	argument: (expected: string, received: string) => string;
	assign: (expected: string, received: string) => string;
	noProperty: (name: string, type: string) => string;
	extraProperty: (name: string, type: string) => string;
	didYouMean: (name: string, suggestion: string) => string;
	noName: (name: string) => string;
	argumentCount: (expected: string, received: string) => string;
	maybeMissing: () => string;
	implicitAny: (name: string) => string;
	typeArgument: (type: string) => string;
	awaitOutside: () => string;
	syntax: () => string;
	other: string;
}

const MISMATCH =
	/^(?:Argument of type|Type) '([^\n]+?)' is not assignable to (?:parameter of )?type '([^\n]+?)'\./;
const MISSING_ONE = /Property '([^']+)' is missing in type '[^\n]+' but required in type '([^']+)'/;
const MISSING_MANY =
	/is missing the following properties from type '([^\n]+?)': ([^\n]+?)(?:, and \d+ more)?\.?$/m;

/** `await` and `for await` outside an async function, or at the top level. */
const AWAIT_OUTSIDE = [1103, 1308, 1375, 1378, 1431, 1432];

function missing({ message }: CodeError): { type: string; fields: string[] } | null {
	const one = MISSING_ONE.exec(message);
	if (one) return { type: one[2], fields: [one[1]] };
	const many = MISSING_MANY.exec(message);
	return many && { type: many[1], fields: many[2].split(', ') };
}

/** The two types of a mismatch, when the error is only about that. */
export function mismatch(error: CodeError): { expected: string; received: string } | null {
	const found = missing(error) ? null : MISMATCH.exec(error.message);
	return found && { received: found[1], expected: found[2] };
}

export function explainWith(texts: Explanations, error: CodeError): string {
	const { code, message } = error;
	if (AWAIT_OUTSIDE.includes(code)) return texts.awaitOutside();
	if (code < 2000) return texts.syntax();

	const lack = missing(error);
	if (lack) return texts.missing(lack.type, lack.fields.map((f) => `\`${f}\``).join(', '));

	const quoted = [...message.matchAll(/'([^']+)'/g)].map((m) => m[1]);
	const [first = '', second = ''] = quoted;
	const types = mismatch(error);

	switch (code) {
		case 2345:
			return types ? texts.argument(types.expected, types.received) : texts.other;
		case 2322:
			return types ? texts.assign(types.expected, types.received) : texts.other;
		case 2339:
			return texts.noProperty(first, second);
		case 2353:
			return texts.extraProperty(first, second);
		case 2551:
		case 2561:
			return texts.didYouMean(first, quoted[quoted.length - 1]);
		case 2552:
			return texts.didYouMean(first, second);
		case 2304:
			return texts.noName(first);
		case 2554: {
			const [expected = '', received = ''] = message.match(/\d+(?:-\d+)?/g) ?? [];
			return texts.argumentCount(expected, received);
		}
		case 2532:
		case 18046:
		case 18047:
		case 18048:
			return texts.maybeMissing();
		case 7006:
		case 7031:
			return texts.implicitAny(first);
		case 2314:
			return texts.typeArgument(first.replace(/<.*$/, ''));
		default:
			return texts.other;
	}
}
