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

	/**
	 * Runs one program in a worker of its own, which never outlives it.
	 * @param {string} url
	 * @param {{ maxOutput: number, limit: number }} bounds
	 * @returns {Promise<{ status: string, output: string, message?: string }>}
	 */
	function execute(url, { maxOutput, limit }) {
		return new Promise((resolve) => {
			const program = new Worker(url);
			let output = '';
			/** @param {{ status: string, message?: string }} end */
			const finish = (end) => {
				clearTimeout(timer);
				program.onmessage = null;
				program.terminate();
				// Not before: Safari may read the address some time after the worker is created.
				URL.revokeObjectURL(url);
				resolve({ output, ...end });
			};
			// The program watches the clock itself; this is for what it cannot interrupt.
			const timer = setTimeout(() => finish({ status: 'timeout' }), limit);
			program.onmessage = ({ data: message }) => {
				if (message?.type === 'output') output = (output + message.text).slice(0, maxOutput);
				if (message?.type === 'timeout') finish({ status: 'timeout' });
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
		});
	}

	/**
	 * @param {Worker} checker
	 * @param {{ id: number, code: string, checks: object, checkLimit: number }} order
	 * @returns {Promise<any>} null when the checker had to be stopped
	 */
	function check(checker, { id, code, checks, checkLimit }) {
		return new Promise((resolve) => {
			const stop = () => {
				checker.terminate();
				startCompiler().catch(() => {});
				resolve(null);
			};
			const timer = setTimeout(stop, checkLimit);
			checker.onmessage = ({ data }) => {
				if (data.id !== id) return;
				clearTimeout(timer);
				resolve(data.failed ? null : data);
			};
			checker.onerror = () => {
				clearTimeout(timer);
				stop();
			};
			checker.postMessage({ id, code, checks });
		});
	}

	/** @param {{ id: number, code: string, checks: object, before: string, after: string, maxOutput: number, limit: number, checkLimit: number }} order */
	async function run(order) {
		const { id, before, after } = order;
		let checker;
		try {
			// Waits for the compiler again when the last run had to stop it.
			checker = await compiler;
		} catch {
			return send({ type: 'load-error' });
		}
		/** @param {object} result */
		const answer = (result) => send({ type: 'result', id, result });

		const checked = await check(checker, order);
		if (!checked) return answer({ status: 'compiler-failure', errors: [], controls: [], output: '' });
		const { errors, controls, js, replay } = checked;
		if (errors.length) return answer({ status: 'compile-error', errors, controls, output: '' });

		const first = await execute(scriptUrl(before, js, after), order);
		const again =
			first.status === 'done' && replay !== null
				? await execute(scriptUrl(before, replay, after), order)
				: null;
		answer({ ...first, errors, controls, replay: again });
	}

	addEventListener('message', ({ source, data }) => {
		if (source !== parent) return;
		if (data.type === 'load') load(data.source);
		if (data.type === 'run') run(data);
	});
	send({ type: 'hello' });
})();
