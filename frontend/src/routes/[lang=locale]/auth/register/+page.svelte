<script lang="ts">
	import { base } from '$app/paths';
	import SEOHead from '$components/shared/SEOHead.svelte';
	import { frenchSpaces } from '$lib/visite/french-spaces';
	import type { PageData } from './$types';

	export let data: PageData;

	const copy = {
		en: {
			title: 'No accounts for now',
			text: 'Reverse Academy is a prototype. The guided tour needs no sign-up: your code and your repairs stay in your browser.',
			promise: 'This site asks for no email address and no password.',
			action: 'Start the tour'
		},
		fr: frenchSpaces({
			title: "Pas de compte pour l'instant",
			text: 'Reverse Academy est un prototype. La visite guidée se fait sans inscription : votre code et vos réparations restent dans votre navigateur.',
			promise: 'Ce site ne demande ni adresse e-mail, ni mot de passe.',
			action: 'Commencer la visite'
		})
	};

	$: t = copy[data.locale];
</script>

<SEOHead locale={data.locale} title={t.title} noindex />

<div class="page">
	<h1>{t.title}</h1>
	<p>{t.text}</p>
	<p>{t.promise}</p>
	<a href="{base}/{data.locale}/visite">{t.action}</a>
</div>

<style>
	.page {
		max-width: var(--max-width-content);
		margin: 0 auto;
		padding: var(--space-16) var(--space-6);
	}

	h1 {
		margin: 0 0 var(--space-4);
	}

	p {
		max-width: 60ch;
		margin: 0 0 var(--space-3);
	}

	a {
		display: inline-flex;
		align-items: center;
		min-height: 48px;
		margin-top: var(--space-4);
		padding: 0 var(--space-6);
		border-radius: var(--radius-sm);
		background: var(--accent);
		color: var(--text-inverse);
		font-weight: 600;
		text-decoration: none;
	}

	a:hover {
		background: var(--accent-hover);
	}

	@media (max-width: 599px) {
		.page {
			padding: var(--space-8) var(--space-4);
		}
	}
</style>
