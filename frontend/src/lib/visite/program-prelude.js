(function (/** @type {Function} */ program, /** @type {number} */ limit) {
	const post = self.postMessage.bind(self);
	const later = self.setTimeout.bind(self);
	let left = limit;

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

	self.addEventListener('unhandledrejection', (event) => fail(event.reason));
	try {
		program({ log: write, info: write, warn: write, error: write }, {});
	} catch (error) {
		fail(error);
	}
	// Promises already settled run before this.
	later(() => post({ type: 'done' }), 0);
})
