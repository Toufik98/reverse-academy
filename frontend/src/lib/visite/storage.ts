import { EXERCISES, MAX_CODE, type ExerciseId } from './exercises';

/** The only key this page writes. */
export const KEY = 'ra:visite:v1';

export interface SavedExercise {
	code: string;
	/** What the last run said. */
	repaired: boolean;
	/** Which accepted output the repair printed; absent once the code has changed. */
	variant?: number;
	/** Set while a program runs. Still there on arrival, it means the page did not survive the run. */
	running?: true;
}

export interface Tour {
	/** 1 to the number of exercises. */
	step: number;
	exercises: Partial<Record<ExerciseId, SavedExercise>>;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Reading `localStorage` can throw by itself when the browser blocks it. */
const browserStore = (): Store => window.localStorage;

export function emptyTour(): Tour {
	return { step: 1, exercises: {} };
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parse(raw: string | null): Tour {
	const tour = emptyTour();
	let saved: unknown;
	try {
		saved = JSON.parse(raw ?? '');
	} catch {
		return tour;
	}
	if (!isRecord(saved)) return tour;

	const { step, exercises } = saved;
	if (Number.isInteger(step) && Number(step) >= 1 && Number(step) <= EXERCISES.length) {
		tour.step = Number(step);
	}
	if (isRecord(exercises)) {
		for (const { id, code, outputs } of EXERCISES) {
			const entry = exercises[id];
			if (!isRecord(entry)) continue;
			tour.exercises[id] = {
				code: typeof entry.code === 'string' && entry.code.length <= MAX_CODE ? entry.code : code,
				repaired: entry.repaired === true
			};
			if (typeof entry.variant === 'number' && entry.variant in outputs) {
				tour.exercises[id]!.variant = entry.variant;
			}
			if (entry.running === true) tour.exercises[id]!.running = true;
		}
	}
	return tour;
}

export function loadTour(store = browserStore): { tour: Tour; available: boolean } {
	try {
		return { tour: parse(store().getItem(KEY)), available: true };
	} catch {
		return { tour: emptyTour(), available: false };
	}
}

export interface Change {
	step: number;
	/** The only exercise to write; without it, only the step changes. */
	id?: ExerciseId;
	exercise?: Partial<SavedExercise>;
}

function apply(tour: Tour, { step, id, exercise }: Change): Tour {
	if (!id) return { ...tour, step };
	const initial = { code: EXERCISES.find((e) => e.id === id)!.code, repaired: false };
	return {
		step,
		exercises: { ...tour.exercises, [id]: { ...initial, ...tour.exercises[id], ...exercise } }
	};
}

/**
 * Applies a change to what is stored now, not to what this page read earlier: another tab may have
 * written since. When nothing can be saved, the change is applied to `current` instead.
 */
export function saveChange(
	current: Tour,
	change: Change,
	store = browserStore
): { tour: Tour; available: boolean } {
	try {
		const tour = apply(parse(store().getItem(KEY)), change);
		store().setItem(KEY, JSON.stringify(tour));
		return { tour, available: true };
	} catch {
		return { tour: apply(current, change), available: false };
	}
}

export function resetTour(store = browserStore): void {
	try {
		store().removeItem(KEY);
	} catch {
		// Nothing was saved either.
	}
}

const RUN_LOCK = `${KEY}:run`;

/** Says to the other tabs that a run is going on. The browser takes the lock back if the page dies. */
export function holdRun(): () => void {
	let release = () => {};
	const over = new Promise<void>((resolve) => (release = resolve));
	navigator.locks?.request(RUN_LOCK, { mode: 'shared' }, () => over).catch(() => {});
	return release;
}

/** True when a run noted in the storage belongs to a tab that is still there. */
export async function isRunHeld(): Promise<boolean> {
	try {
		const { held } = await navigator.locks.query();
		return held?.some(({ name }) => name === RUN_LOCK) ?? false;
	} catch {
		return false;
	}
}
