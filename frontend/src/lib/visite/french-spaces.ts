/** Puts the unbreakable spaces French typography asks for, outside `code`. */
function text(value: string): string {
	return value
		.split('`')
		.map((part, i) =>
			i % 2
				? part
				: part
						.replace(/ ([:;?!»])/g, '\u00a0$1')
						.replace(/« /g, '«\u00a0')
						.replace(/(\d) (?=\d{3}\b)/g, '$1\u00a0')
		)
		.join('`');
}

/** Same, for every text of an object, including the ones built by a function. */
export function frenchSpaces<T>(value: T): T {
	if (typeof value === 'string') return text(value) as T;
	if (Array.isArray(value)) return value.map(frenchSpaces) as T;
	if (typeof value === 'function') {
		return ((...args: unknown[]) => frenchSpaces(value(...args))) as T;
	}
	if (typeof value === 'object' && value !== null) {
		return Object.fromEntries(
			Object.entries(value).map(([key, item]) => [key, frenchSpaces(item)])
		) as T;
	}
	return value;
}
