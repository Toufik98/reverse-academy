import { base } from '$app/paths';
import { detectLocale } from '$lib/i18n';
import type { RequestHandler } from './$types';

/** Same page, with the language of the visitor in the address. */
export const GET: RequestHandler = ({ params, url, request, cookies }) => {
	const locale = detectLocale(request.headers.get('accept-language'), cookies.get('ra-locale'));
	const page = [params.section, ...params.rest.split('/').filter(Boolean)].map(encodeURIComponent);
	return new Response(null, {
		status: 307,
		headers: {
			Location: `${base}/${locale}/${page.join('/')}${url.search}`,
			Vary: 'Accept-Language, Cookie'
		}
	});
};
