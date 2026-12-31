import { describe, expect, it } from 'vitest';
import { validateStep } from '$engine/step-validator';
import type { ExecutionResult } from '$types/execution';
import type { Step } from '$types/path';

/** Not used by any page today: the tour judges answers in $lib/visite/judge. */
const step = (content: object, type = 'challenge') =>
	({ id: 's', order: 1, title: '', type, xpReward: 1, content }) as unknown as Step;
const ran: ExecutionResult = { success: true, output: '', error: null, tier: 'browser' };
const failed: ExecutionResult = { success: false, output: '', error: 'boom', tier: 'browser' };

describe('validateStep', () => {
	it('lets reading steps through', () => {
		expect(validateStep(step({}, 'reveal'), '', failed).correct).toBe(true);
	});

	it('uses the pattern first, and gives the message of the step', () => {
		const challenge = step({ validationRegex: 'b+', errorMessage: 'no b' });
		expect(validateStep(challenge, 'abb', failed).correct).toBe(true);
		expect(validateStep(challenge, 'a', ran)).toEqual({ correct: false, feedback: 'no b' });
	});

	it('uses the run when the pattern is absent or broken', () => {
		expect(validateStep(step({ validationRegex: '(' }), 'x', ran).correct).toBe(true);
		expect(validateStep(step({}), 'x', failed)).toEqual({ correct: false, feedback: 'boom' });
	});
});
