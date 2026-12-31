import ts from 'typescript';
import { createChecker } from './checker';
import type { Control } from './exercises';
import { LIBS } from './libs';

const checker = createChecker(ts, LIBS);

self.onmessage = ({ data }: MessageEvent<{ id: number; code: string; controls: Control[] }>) => {
	try {
		self.postMessage({ id: data.id, ...checker.check(data.code, data.controls) });
	} catch {
		self.postMessage({ id: data.id, failed: true });
	}
};

// Reading the standard library once here keeps it out of the first run's five seconds.
checker.check('', []);
self.postMessage({ ready: true });
