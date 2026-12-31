import type { Handle } from '@sveltejs/kit';
import { DEFAULT_LOCALE } from '$types/i18n';

/** Writes the language of the page in <html lang>, so it is right before any script runs. */
export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('%ra.lang%', event.params.lang ?? DEFAULT_LOCALE)
	});
