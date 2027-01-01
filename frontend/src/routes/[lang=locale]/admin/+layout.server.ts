import type { LayoutServerLoad } from './$types';
import { error, redirect } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { base } from '$app/paths';

export const load: LayoutServerLoad = async ({ cookies, params, url }) => {
	// Content is edited on a developer's machine. The built site has no such area, whatever the cookie;
	// every page below waits for this answer before it reads anything.
	if (!dev) throw error(404);

	const adminToken = cookies.get('ra-admin-token');
	const isLoginPage = url.pathname.endsWith('/admin/login');

	// If no admin token cookie and not on login page, redirect to admin login
	if (!adminToken && !isLoginPage) {
		throw redirect(302, `${base}/${params.lang}/admin/login`);
	}

	return {
		adminToken: adminToken || '',
		locale: params.lang
	};
};
