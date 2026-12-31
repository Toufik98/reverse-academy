import { describe, expect, it } from 'vitest';
import { EXERCISES, MAX_CODE } from '$lib/visite/exercises';
import { emptyTour, KEY, loadTour, resetTour, saveChange } from '$lib/visite/storage';

function memory(initial: Record<string, string> = {}) {
	const data = new Map(Object.entries(initial));
	return {
		data,
		getItem: (k: string) => data.get(k) ?? null,
		setItem: (k: string, v: string) => void data.set(k, v),
		removeItem: (k: string) => void data.delete(k)
	};
}

const blocked = () => {
	throw new DOMException('denied', 'SecurityError');
};

describe('tour storage', () => {
	it('gives back what was saved', () => {
		const store = memory();
		const exercise = { code: 'x', repaired: true, variant: 1 };
		const tour = { step: 2, exercises: { argument: exercise } };
		const change = { step: 2, id: 'argument', exercise } as const;
		expect(saveChange(emptyTour(), change, () => store)).toEqual({ tour, available: true });
		expect([...store.data.keys()]).toEqual(['ra:visite:v1']);
		expect(loadTour(() => store)).toEqual({ tour, available: true });
	});

	it('keeps what another tab has written since', () => {
		const store = memory();
		const mine = loadTour(() => store).tour;
		saveChange(emptyTour(), { step: 1, id: 'argument', exercise: { code: 'a', repaired: true } }, () => store);
		const { tour } = saveChange(mine, { step: 2, id: 'property', exercise: { code: 'b' } }, () => store);
		expect(tour.exercises).toEqual({
			argument: { code: 'a', repaired: true },
			property: { code: 'b', repaired: false }
		});
		expect(loadTour(() => store).tour).toEqual(tour);
		// Moving to another repair writes the place only.
		expect(saveChange(emptyTour(), { step: 3 }, () => store).tour).toEqual({ ...tour, step: 3 });
	});

	it('remembers a run that has not finished', () => {
		const store = memory();
		saveChange(emptyTour(), { step: 1, id: 'argument', exercise: { code: 'a', running: true } }, () => store);
		expect(loadTour(() => store).tour.exercises.argument?.running).toBe(true);
		saveChange(emptyTour(), { step: 1, id: 'argument', exercise: { running: undefined } }, () => store);
		expect(loadTour(() => store).tour.exercises.argument).toEqual({ code: 'a', repaired: false });
	});

	it.each([
		['broken JSON', '{'],
		['another shape', '[]'],
		['null', 'null'],
		['a step out of range', '{"step":9,"exercises":{}}']
	])('starts again from %s', (_name, raw) => {
		expect(loadTour(() => memory({ [KEY]: raw }))).toEqual({ tour: emptyTour(), available: true });
	});

	it('drops unknown exercises and oversized code', () => {
		const raw = JSON.stringify({
			step: 1,
			exercises: {
				other: { code: 'x', repaired: true },
				argument: { code: 'x'.repeat(MAX_CODE + 1), repaired: true }
			}
		});
		expect(loadTour(() => memory({ [KEY]: raw })).tour).toEqual({
			step: 1,
			exercises: { argument: { code: EXERCISES[0].code, repaired: true } }
		});
	});

	it('erases its own key and nothing else', () => {
		const store = memory({ [KEY]: '{}', 'ra:theme': 'dark' });
		resetTour(() => store);
		expect([...store.data.entries()]).toEqual([['ra:theme', 'dark']]);
	});

	it('says when the browser blocks it, without throwing', () => {
		expect(loadTour(blocked)).toEqual({ tour: emptyTour(), available: false });
		expect(saveChange(emptyTour(), { step: 1, id: 'argument', exercise: { code: 'a' } }, blocked)).toEqual({
			tour: { step: 1, exercises: { argument: { code: 'a', repaired: false } } },
			available: false
		});
		expect(() => resetTour(blocked)).not.toThrow();
	});
});
