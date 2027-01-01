(function (/** @type {Function} */ program, /** @type {number} */ limit, /** @type {number} */ time) {
	const post = self.postMessage.bind(self);
	const later = self.setTimeout.bind(self);
	const reject = self.Promise.reject.bind(self.Promise);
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

	/** @type {{ reason: object, next: Function } | null} */
	let witness = null;
	self.addEventListener('unhandledrejection', (event) => {
		event.preventDefault();
		if (event.reason !== witness?.reason) return fail(event.reason);
		witness?.next();
	});

	/**
	 * Goes on once every failed promise has been reported. Chromium and Firefox report them after the
	 * next task, WebKit before; but always in order. So one more promise is made to fail, as a witness.
	 * @param {Function} step
	 */
	function whenReported(step) {
		later(() => {
			let gone = false;
			const next = () => {
				if (gone) return;
				gone = true;
				step();
			};
			witness = { reason: {}, next };
			reject(witness.reason);
			// Only for a browser that would not report it.
			later(next, 200);
		}, 0);
	}

	/** @type {{ __probe?: Function }} */
	const exported = {};
	try {
		program({ log: write, info: write, warn: write, error: write }, exported, tick);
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
