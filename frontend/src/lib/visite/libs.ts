/**
 * TypeScript's own declarations for the JavaScript standard library, without the
 * page (no DOM): `String`, `Map` and the rest are known, `document` and `fetch` are not.
 */
const files = import.meta.glob<string>(
	[
		'/node_modules/typescript/lib/lib.es5.d.ts',
		'/node_modules/typescript/lib/lib.es20{15,16,17,18,19,20,21,22}*.d.ts',
		'/node_modules/typescript/lib/lib.decorators*.d.ts',
		'!/node_modules/typescript/lib/*.full.d.ts'
	],
	{ query: '?raw', import: 'default', eager: true }
);

export const LIBS: Record<string, string> = {
	'lib.console.d.ts': `declare var console: {
  log(...data: unknown[]): void;
  info(...data: unknown[]): void;
  warn(...data: unknown[]): void;
  error(...data: unknown[]): void;
};`,
	...Object.fromEntries(
		Object.entries(files).map(([path, text]) => [path.slice(path.lastIndexOf('/') + 1), text])
	)
};
