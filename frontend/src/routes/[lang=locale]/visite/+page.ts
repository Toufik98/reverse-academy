import { EXERCISES } from '$lib/visite/exercises';
import type { PageLoad } from './$types';

/** `?n=2` opens the second repair. Without it, the page goes back to where the visitor stopped. */
export const load: PageLoad = ({ url }) => {
	const n = Number(url.searchParams.get('n'));
	const chosen = Number.isInteger(n) && n >= 1 && n <= EXERCISES.length;
	return { step: chosen ? n : 1, chosen };
};
