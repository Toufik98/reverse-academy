/*
 * Runs inside <iframe sandbox="allow-scripts">: an origin of its own, no network, no storage.
 * This thread only starts and stops workers, so a program that never ends cannot block it.
 */
(() => {
	/** @param {object} message */
	const send = (message) => parent.postMessage(message, '*');
	/** @param {BlobPart[]} parts */
	const scriptUrl = (...parts) =>
		URL.createObjectURL(new Blob(parts, { type: 'text/javascript' }));

	let compilerUrl = '';
	/** @type {Promise<Worker>} */
	let compiler;

	function startCompiler() {
		compiler = new Promise((resolve, reject) => {
			const worker = new Worker(compilerUrl);
			worker.onmessage = () => resolve(worker);
			worker.onerror = () => reject(new Error('Compiler'));
		});
		return compiler;
	}

	/** @param {Blob} source */
	async function load(source) {
		compilerUrl = scriptUrl(source);
		try {
			await startCompiler();
			send({ type: 'ready' });
		} catch {
			send({ type: 'load-error' });
		}
	}

	/** @param {{ id: number, code: string, controls: object[], before: string, after: string, maxOutput: number, limit: number }} order */
	async function run({ id, code, controls, before, after, maxOutput, limit }) {
		let checker;
		try {
			// Waits for the compiler again when the last run had to stop it.
			checker = await compiler;
		} catch {
			return send({ type: 'load-error' });
		}

		const result = { errors: [], controls: [], output: '' };
		/** @type {Worker | undefined} */
		let program;
		let over = false;
		/** @param {object} more */
		const finish = (more) => {
			if (over) return;
			over = true;
			clearTimeout(timer);
			program?.terminate();
			send({ type: 'result', id, result: { ...result, ...more } });
		};
		const timer = setTimeout(() => {
			if (!program) {
				checker.terminate();
				startCompiler().catch(() => {});
			}
			finish({ status: 'timeout' });
		}, limit);

		checker.onmessage = ({ data }) => {
			if (data.id !== id || over) return;
			if (data.failed) return finish({ status: 'compiler-failure' });
			result.errors = data.errors;
			result.controls = data.controls;
			if (data.errors.length) return finish({ status: 'compile-error' });

			const url = scriptUrl(before, data.js, after);
			program = new Worker(url);
			URL.revokeObjectURL(url);
			program.onmessage = ({ data: message }) => {
				if (message?.type === 'output') {
					result.output = (result.output + message.text).slice(0, maxOutput);
				}
				if (message?.type === 'limit') finish({ status: 'output-limit' });
				if (message?.type === 'error') {
					finish({ status: 'runtime-error', message: String(message.message) });
				}
				if (message?.type === 'done') finish({ status: 'done' });
			};
			program.onerror = (event) => {
				event.preventDefault();
				finish({ status: 'runtime-error', message: event.message || 'Error' });
			};
		};
		checker.onerror = () => {
			checker.terminate();
			startCompiler().catch(() => {});
			finish({ status: 'compiler-failure' });
		};
		checker.postMessage({ id, code, controls });
	}

	addEventListener('message', ({ source, data }) => {
		if (source !== parent) return;
		if (data.type === 'load') load(data.source);
		if (data.type === 'run') run(data);
	});
	send({ type: 'hello' });
})();
