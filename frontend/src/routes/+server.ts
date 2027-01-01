import type { RequestHandler } from './$types';
import { base } from '$app/paths';
import { detectLocale } from '$lib/i18n';

/** Root route: detect Accept-Language → redirect to /en or /fr */
export const GET: RequestHandler = ({ request, cookies }) => {
	// Check stored preference first
	const stored = cookies.get('ra-locale');
	if (stored === 'en' || stored === 'fr') {
		return new Response(null, {
			status: 302,
			headers: { Location: `${base}/${stored}` }
		});
	}

	const locale = detectLocale(request.headers.get('accept-language'));

	cookies.set('ra-locale', locale, {
		path: '/',
		maxAge: 60 * 60 * 24 * 365,
		httpOnly: false,
		sameSite: 'lax'
	});

	return new Response(null, {
		status: 302,
		headers: { Location: `${base}/${locale}` }
	});
};
