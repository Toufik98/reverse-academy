import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

/** Without this route, an unknown address gets SvelteKit's bare page, with no title or language. */
export const load: PageLoad = () => error(404);
