import { describe, expect, it } from 'vitest';
import { evaluateTutorRules } from '$engine/tutor-rules';
import type { LearnerContext } from '$types/tutor';

const context: LearnerContext = {
	attempts: 1,
	hintUsed: false,
	correctAnswer: false,
	timeOnStep: 0,
	consecutiveFailures: 0,
	stepType: 'challenge'
};

describe('evaluateTutorRules', () => {
	it.each([
		['nothing after one wrong answer', {}, null],
		['fast track when the first answer is right', { correctAnswer: true }, 'FAST_TRACK'],
		['a hint after three attempts', { attempts: 3 }, 'OFFER_HINT'],
		['no second hint', { attempts: 3, hintUsed: true }, null],
		['smaller pieces after two minutes', { timeOnStep: 120_001 }, 'SUGGEST_DECOMPOSE'],
		['part of the theory after five attempts', { attempts: 5 }, 'REVEAL_PARTIAL_THEORY'],
		['the prerequisites first', { attempts: 5, consecutiveFailures: 3 }, 'OFFER_PREREQUISITE_PATH']
	] as const)('offers %s', (_name, change, action) => {
		expect(evaluateTutorRules({ ...context, ...change })).toBe(action);
	});
});
