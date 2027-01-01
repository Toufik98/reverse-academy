export type Kind = 'plain' | 'comment' | 'string' | 'keyword' | 'type' | 'number';

export interface Piece {
	text: string;
	kind: Kind;
	marked: boolean;
}

/** Line and column start at 1. */
export interface Mark {
	line: number;
	column: number;
	length: number;
}

const TOKEN =
	/(?<comment>\/\/.*|\/\*[\s\S]*?(?:\*\/|$))|(?<string>`(?:\\[\s\S]|[^\\`])*`?|'(?:\\.|[^\\'\n])*'?|"(?:\\.|[^\\"\n])*"?)|\b(?:(?<keyword>as|class|const|else|export|extends|for|function|if|import|in|interface|is|keyof|let|new|return|type|typeof|while)|(?<type>any|boolean|never|null|number|string|undefined|unknown|void|[A-Z]\w*)|(?<number>\d[\d_.]*))\b/g;

/** Splits code into lines of coloured pieces, for display only. */
export function highlight(code: string, marks: readonly Mark[] = []): Piece[][] {
	const lines: Piece[][] = [[]];

	function add(text: string, kind: Kind) {
		text.split('\n').forEach((part, i) => {
			if (i) lines.push([]);
			if (part) lines[lines.length - 1].push({ text: part, kind, marked: false });
		});
	}

	let at = 0;
	for (const match of code.matchAll(TOKEN)) {
		add(code.slice(at, match.index), 'plain');
		const kind = Object.entries(match.groups ?? {}).find(([, text]) => text)?.[0] as Kind;
		add(match[0], kind);
		at = match.index + match[0].length;
	}
	add(code.slice(at), 'plain');

	for (const { line, column, length } of marks) {
		if (lines[line - 1]) lines[line - 1] = mark(lines[line - 1], column - 1, column - 1 + length);
	}
	return lines;
}

function mark(pieces: Piece[], from: number, to: number): Piece[] {
	let start = 0;
	return pieces.flatMap((piece) => {
		const a = Math.min(Math.max(from - start, 0), piece.text.length);
		const b = Math.min(Math.max(to - start, 0), piece.text.length);
		start += piece.text.length;
		return [
			{ ...piece, text: piece.text.slice(0, a) },
			{ ...piece, text: piece.text.slice(a, b), marked: true },
			{ ...piece, text: piece.text.slice(b) }
		].filter(({ text }) => text);
	});
}
