import ts from 'typescript';
import { createChecker, type Checks } from './checker';
import { LIBS } from './libs';

const checker = createChecker(ts, LIBS);

self.onmessage = ({ data }: MessageEvent<{ id: number; code: string; checks: Checks }>) => {
	try {
		self.postMessage({ id: data.id, ...checker.check(data.code, data.checks) });
	} catch {
		self.postMessage({ id: data.id, failed: true });
	}
};

// Reading the standard library once here keeps it out of the first run.
checker.check('');
self.postMessage({ ready: true });
