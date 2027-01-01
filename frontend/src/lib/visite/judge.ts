import { CALLED, PROBE, type CodeError, type ControlResult } from './checker';
import type { Exercise } from './exercises';

/** How one program ended. */
export type Execution = { output: string } & (
	| { status: 'done' | 'timeout' | 'output-limit' }
	| { status: 'runtime-error'; message: string }
);

/** What came back from the sandbox, before any judgement. */
export type RunResult = { errors: CodeError[]; controls: ControlResult[] } & (
	| { status: 'compile-error' | 'compiler-failure'; output: string }
	/** `replay` is null when the program did not end, or no longer holds the data to replace. */
	| (Execution & { replay: Execution | null })
);

export type Verdict =
	| { kind: 'compile-error'; errors: CodeError[] }
	| { kind: 'runtime-error'; message: string; output: string }
	| { kind: 'compiler-failure' | 'timeout' | 'output-limit'; output: string }
	| { kind: 'wrong-output'; output: string; expected: string }
	| { kind: 'control'; control: string; output: string; again?: { output: string; expected: string } }
	| { kind: 'repaired'; output: string; variant: number };

/** "Cannot find name", with or without a suggestion. */
const UNKNOWN_NAME = [2304, 2552];

export function judge(exercise: Exercise, result: RunResult): Verdict {
	const { output } = result;
	if (result.status === 'compile-error') return { kind: result.status, errors: result.errors };
	if (result.status === 'runtime-error') {
		return { kind: result.status, message: result.message, output };
	}
	if (result.status !== 'done') return { kind: result.status, output };

	const variant = exercise.outputs.indexOf(output.trim());
	if (variant < 0) return { kind: 'wrong-output', output, expected: exercise.outputs[0] };

	const refusal = (control: string): Verdict => ({ kind: 'control', control, output });
	for (const control of exercise.controls) {
		const errors = result.controls.find((c) => c.id === control.id)?.errors ?? [];
		// Only where the code must compile: elsewhere, an unknown name is a refusal like another.
		if (control.expect === 'accepted' && errors.some((code) => UNKNOWN_NAME.includes(code))) {
			return refusal('renamed');
		}
		const compiled = errors.length === 0;
		if (compiled !== (control.expect === 'accepted')) {
			return refusal(control.id);
		}
	}

	if (!result.replay) return refusal('data');
	const { replay } = result;
	const [main, probe] = replay.output.split(`${PROBE}\n`);
	const again = { output: main.replaceAll(`${CALLED}\n`, ''), expected: exercise.replay.outputs[variant] };
	if (probe === undefined) {
		// Stopped before the end of the program itself.
		if (replay.status === 'runtime-error') again.output += replay.message;
		return { kind: 'control', control: 'other-data', output, again };
	}
	if (again.output.trim() !== again.expected) return { kind: 'control', control: 'other-data', output, again };
	if (!main.includes(CALLED)) return refusal('no-call');
	if (probe.replaceAll(`${CALLED}\n`, '').trim() !== (exercise.replay.probe?.output ?? '')) {
		return refusal('other-change');
	}
	return { kind: 'repaired', output, variant };
}
