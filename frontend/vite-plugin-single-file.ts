import { build, type Plugin } from 'vite';

const SUFFIX = '?single-file';
const DEV_PATH = '/@single-file/';

/**
 * `import url from './x.ts?single-file'` bundles x.ts and everything it imports into
 * one classic script and gives its address.
 *
 * Vite's own `?worker&url` does it in the build only: in development it serves a module
 * with imports, which the opaque origin of the sandbox cannot follow.
 */
export function singleFile(): Plugin {
	let root = '';
	let serving = false;
	const ready = new Map<string, Promise<string>>();

	function bundle(file: string): Promise<string> {
		let code = ready.get(file);
		if (!code) {
			code = build({
				configFile: false,
				root,
				logLevel: 'error',
				build: {
					write: false,
					copyPublicDir: false,
					minify: 'esbuild',
					target: 'es2022',
					lib: { entry: file, formats: ['iife'], name: 'singleFile' }
				}
			}).then((result) => {
				const [output] = Array.isArray(result) ? result : [result];
				if (!('output' in output)) throw new Error(`No output for ${file}`);
				return output.output[0].code;
			});
			ready.set(file, code);
		}
		return code;
	}

	return {
		name: 'single-file',
		enforce: 'pre',
		configResolved(config) {
			root = config.root;
			serving = config.command === 'serve';
		},
		async resolveId(id, importer) {
			if (!id.endsWith(SUFFIX)) return null;
			const found = await this.resolve(id.slice(0, -SUFFIX.length), importer);
			return found && found.id + SUFFIX;
		},
		async load(id, { ssr } = {}) {
			if (!id.endsWith(SUFFIX)) return null;
			// Only the browser asks for the address.
			if (ssr) return `export default '';`;
			const file = id.slice(0, -SUFFIX.length);
			if (serving) return `export default ${JSON.stringify(DEV_PATH + encodeURIComponent(file))};`;
			const name = file.slice(file.lastIndexOf('/') + 1).replace(/\.ts$/, '.js');
			const asset = this.emitFile({ type: 'asset', name, source: await bundle(file) });
			return `export default import.meta.ROLLUP_FILE_URL_${asset};`;
		},
		configureServer(server) {
			server.middlewares.use(async (request, response, next) => {
				const at = request.url?.indexOf(DEV_PATH) ?? -1;
				if (at < 0) return next();
				const file = decodeURIComponent(request.url!.slice(at + DEV_PATH.length));
				if (!file.startsWith(`${root}/src/`)) return next();
				try {
					const code = await bundle(file);
					response.setHeader('Content-Type', 'text/javascript');
					response.end(code);
				} catch (error) {
					next(error);
				}
			});
		}
	};
}
