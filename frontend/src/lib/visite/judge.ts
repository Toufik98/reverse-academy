import type { CodeError, ControlResult } from './checker';
import type { Exercise } from './exercises';

/** What came back from the sandbox, before any judgement. */
export type RunResult = {
	errors: CodeError[];
	controls: ControlResult[];
	output: string;
} & (
	| { status: 'compile-error' | 'compiler-failure' | 'done' | 'timeout' | 'output-limit' }
	| { status: 'runtime-error'; message: string }
);

export type Verdict =
	| { kind: 'compile-error'; errors: CodeError[] }
	| { kind: 'runtime-error'; message: string; output: string }
	| { kind: 'compiler-failure' | 'timeout' | 'output-limit'; output: string }
	| { kind: 'wrong-output'; output: string; expected: string }
	| { kind: 'control'; control: string; output: string }
	| { kind: 'repaired'; output: string; variant: number };

export function judge(exercise: Exercise, result: RunResult): Verdict {
	const { output } = result;
	if (result.status === 'compile-error') return { kind: result.status, errors: result.errors };
	if (result.status === 'runtime-error') {
		return { kind: result.status, message: result.message, output };
	}
	if (result.status !== 'done') return { kind: result.status, output };

	const variant = exercise.outputs.indexOf(output.trim());
	if (variant < 0) return { kind: 'wrong-output', output, expected: exercise.outputs[0] };

	for (const control of exercise.controls) {
		const compiled = result.controls.find((c) => c.id === control.id)?.errors.length === 0;
		if (compiled !== (control.expect === 'accepted')) {
			return { kind: 'control', control: control.id, output };
		}
	}
	return { kind: 'repaired', output, variant };
}
