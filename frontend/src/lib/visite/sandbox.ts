import compilerUrl from './compiler.worker.ts?single-file';
import frameScript from './frame.js?raw';
import type { Checks } from './checker';
import { CHECK_LIMIT_MS, MAX_OUTPUT, TIME_LIMIT_MS } from './exercises';
import type { RunResult } from './judge';
import { programParts } from './program';

/**
 * The frame has no `allow-same-origin`: its origin is opaque, so it cannot read the
 * cookies or the storage of this site. Its workers inherit the policy below, which
 * closes the network, except for what Firefox lets through: program-prelude.js takes
 * that away from each program before it starts.
 */
const POLICY =
	"default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; connect-src 'none'";

const FRAME_START_MS = 30_000;

type FrameMessage =
	| { type: 'hello' | 'ready' | 'load-error' }
	| { type: 'result'; id: number; result: RunResult };

export class LoadError extends Error {}

/** Compiles and runs programs away from the page. Nothing is loaded before the first run. */
export class Sandbox {
	private frame: HTMLIFrameElement | null = null;
	private ready: Promise<void> | null = null;
	private listener: ((message: FrameMessage) => void) | null = null;
	private lastRun = 0;

	get loaded(): boolean {
		return this.isLoaded;
	}
	private isLoaded = false;

	async load(): Promise<void> {
		this.ready ??= this.start();
		try {
			await this.ready;
			this.isLoaded = true;
		} catch {
			this.dispose();
			throw new LoadError();
		}
	}

	async run(code: string, { controls, replay, uses }: Checks): Promise<RunResult> {
		await this.load();
		const id = ++this.lastRun;
		return new Promise((resolve, reject) => {
			this.listener = (message) => {
				if (message.type === 'result' && message.id === id) resolve(message.result);
				if (message.type === 'load-error') {
					this.dispose();
					reject(new LoadError());
				}
			};
			this.post({
				type: 'run',
				id,
				code,
				checks: { controls, replay, uses },
				...programParts(MAX_OUTPUT, TIME_LIMIT_MS),
				maxOutput: MAX_OUTPUT,
				limit: TIME_LIMIT_MS,
				checkLimit: CHECK_LIMIT_MS
			});
		});
	}

	dispose(): void {
		window.removeEventListener('message', this.receive);
		this.frame?.remove();
		this.frame = null;
		this.ready = null;
		this.listener = null;
		this.isLoaded = false;
	}

	private async start(): Promise<void> {
		const response = await fetch(compilerUrl);
		if (!response.ok) throw new LoadError();
		const source = await response.blob();

		await new Promise<void>((resolve, reject) => {
			const timer = setTimeout(() => reject(new LoadError()), FRAME_START_MS);
			this.listener = ({ type }) => {
				if (type === 'hello') this.post({ type: 'load', source });
				if (type === 'ready' || type === 'load-error') clearTimeout(timer);
				if (type === 'ready') resolve();
				if (type === 'load-error') reject(new LoadError());
			};
			window.addEventListener('message', this.receive);
			const frame = document.createElement('iframe');
			frame.setAttribute('sandbox', 'allow-scripts');
			frame.hidden = true;
			frame.title = 'sandbox';
			frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="${POLICY}"><script>${frameScript}</script>`;
			this.frame = frame;
			document.body.append(frame);
		});
	}

	private post(message: object): void {
		// The frame's origin is opaque: '*' is the only target that can reach it.
		this.frame?.contentWindow?.postMessage(message, '*');
	}

	private receive = (event: MessageEvent<FrameMessage>): void => {
		if (event.source === this.frame?.contentWindow) this.listener?.(event.data);
	};
}
