import { base } from '$app/paths';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** The full paths are not open yet; the guided tour is what can be used today. */
export const GET: RequestHandler = ({ params }) => redirect(307, `${base}/${params.lang}/visite`);
