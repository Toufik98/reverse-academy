import type { ParamMatcher } from '@sveltejs/kit';

/** Pages that can be asked for without a language in the address. */
export const match: ParamMatcher = (param) =>
	/^(visite|explore|learn|auth|profile|onboarding)$/.test(param);
