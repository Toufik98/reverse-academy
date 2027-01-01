import { base } from '$app/paths';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** There are no accounts: every old account address leads to the page that says so. */
export const GET: RequestHandler = ({ params }) =>
	redirect(307, `${base}/${params.lang}/auth/register`);
