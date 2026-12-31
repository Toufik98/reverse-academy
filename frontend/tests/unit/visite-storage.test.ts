import { describe, expect, it } from 'vitest';
import { EXERCISES, MAX_CODE } from '$lib/visite/exercises';
import { emptyTour, KEY, loadTour, resetTour, saveTour } from '$lib/visite/storage';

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
		const tour = { step: 2, exercises: { argument: { code: 'x', repaired: true } } };
		expect(saveTour(tour, () => store)).toBe(true);
		expect([...store.data.keys()]).toEqual(['ra:visite:v1']);
		expect(loadTour(() => store)).toEqual({ tour, available: true });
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
		expect(saveTour(emptyTour(), blocked)).toBe(false);
		expect(() => resetTour(blocked)).not.toThrow();
	});
});
