(function (/** @type {Function} */ program, /** @type {number} */ limit, /** @type {number} */ time) {
	const post = self.postMessage.bind(self);
	const later = self.setTimeout.bind(self);
	const now = Date.now;
	const end = now() + time;
	let left = limit;

	/** Called on every turn of a loop and in every function: see `guard` in checker.ts. */
	function tick() {
		if (now() < end) return;
		post({ type: 'timeout' });
		throw new Error('Time limit');
	}

	/** @param {unknown} value */
	function format(value) {
		if (typeof value === 'string') return value;
		if (typeof value === 'object' && value !== null) {
			try {
				return JSON.stringify(value) ?? String(value);
			} catch {
				return Object.prototype.toString.call(value);
			}
		}
		return String(value);
	}

	/** @param {unknown[]} values */
	function write(...values) {
		if (left <= 0) throw new Error('Output limit');
		const line = values.map(format).join(' ') + '\n';
		post({ type: 'output', text: line.slice(0, left) });
		left -= line.length;
		if (left <= 0) {
			post({ type: 'limit' });
			throw new Error('Output limit');
		}
	}

	/** @param {any} error */
	function fail(error) {
		const message = error && error.name ? error.name + ': ' + error.message : String(error);
		post({ type: 'error', message: message.slice(0, 500) });
	}

	self.addEventListener('unhandledrejection', (event) => {
		event.preventDefault();
		fail(event.reason);
	});

	/**
	 * Goes on once every failed promise has been reported. WebKit reports them before the next task.
	 * Chromium and Firefox add a task for it when the current one ends, so after a timer that is
	 * already waiting but before the next timer: hence two in a row. No promise is made to fail here
	 * as a landmark, since Firefox writes it to the console even when the event is cancelled.
	 * @param {Function} step
	 */
	function whenReported(step) {
		later(() => later(step, 0), 0);
	}

	/**
	 * The language itself, without what browsers add to it: requests, workers, fonts, storage...
	 * The policy of the sandbox should be enough to close the network, but Firefox applies it neither
	 * to an EventSource nor to a FontFace of a worker. What may stay is listed, not what must go: a way
	 * out that a browser adds later is closed too. The compiler knows no other name (see libs.ts).
	 */
	const language = new Set(
		(
			'globalThis undefined NaN Infinity isFinite isNaN parseFloat parseInt eval escape unescape ' +
			'decodeURI decodeURIComponent encodeURI encodeURIComponent ' +
			'Object Function Boolean Symbol Number BigInt Math Date String RegExp JSON Intl Temporal ' +
			'Reflect Proxy Promise Iterator Map Set WeakMap WeakSet WeakRef FinalizationRegistry ' +
			'Error AggregateError EvalError RangeError ReferenceError SyntaxError TypeError URIError ' +
			'SuppressedError DisposableStack AsyncDisposableStack ' +
			'Array ArrayBuffer SharedArrayBuffer Atomics DataView ' +
			'Int8Array Uint8Array Uint8ClampedArray Int16Array Uint16Array Int32Array Uint32Array ' +
			'BigInt64Array BigUint64Array Float16Array Float32Array Float64Array'
		).split(' ')
	);
	/** Up to Object.prototype, the only one without a prototype, which belongs to the language. */
	for (let scope = self; Object.getPrototypeOf(scope); scope = Object.getPrototypeOf(scope)) {
		for (const name of Reflect.ownKeys(scope)) {
			if (typeof name === 'symbol' || !language.has(name)) Reflect.deleteProperty(scope, name);
		}
	}
	const shown = { log: write, info: write, warn: write, error: write };
	Object.defineProperty(globalThis, 'console', { value: shown, configurable: true, writable: true });

	/** @type {{ __probe?: Function }} */
	const exported = {};
	try {
		program(shown, exported, tick);
	} catch (error) {
		fail(error);
	}
	// No promise is left to settle by then.
	whenReported(() => {
		try {
			exported.__probe?.();
		} catch (error) {
			fail(error);
		}
		whenReported(() => post({ type: 'done' }));
	});
})
