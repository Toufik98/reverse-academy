import { describe, expect, it } from 'vitest';
import { calculatePathXP, calculateStepXP } from '$engine/xp-calculator';
import path from '../../src/content/en/paths/typescript-error-detective.json';
import type { LearningPath } from '$types/path';

const typed = path as unknown as LearningPath;
const step = { ...typed.steps[0], xpReward: 10 };

describe('experience points', () => {
	it.each([
		[1, false, 30],
		[1, true, 20],
		[2, false, 15],
		[3, true, 10]
	])('step in %i attempt(s), hint used: %s', (attempts, hint, total) => {
		expect(calculateStepXP(step, attempts, hint).totalXP).toBe(total);
	});

	it('rewards a path done quickly and without hints', () => {
		const small = { ...typed, xpReward: 100 };
		const steps = small.steps.length;
		expect(calculatePathXP(small, steps, 0, small.estimatedMinutes - 1).totalXP).toBe(293);
		expect(calculatePathXP(small, steps * 2, 1, small.estimatedMinutes).totalXP).toBe(100);
	});
});
