import prelude from './program-prelude.js?raw';

/** What goes before and after a compiled program, in the one-shot worker that runs it. */
export function programParts(maxOutput: number, limit: number): { before: string; after: string } {
	return {
		before: `${prelude.trim()}(function (console, exports, __tick) {\n`,
		after: `\n}, ${maxOutput}, ${limit});`
	};
}
