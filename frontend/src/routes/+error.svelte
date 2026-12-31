<script lang="ts">
	import { base } from '$app/paths';
	import { page } from '$app/stores';

	/** Outside /en and /fr, the language is not known: both are given. */
	const texts = {
		en: { missing: 'Page not found', broken: 'Something went wrong', home: 'Go to the home page' },
		fr: { missing: 'Page introuvable', broken: 'Une erreur est survenue', home: "Aller à l'accueil" }
	};
	$: kind = $page.status === 404 ? ('missing' as const) : ('broken' as const);
</script>

<svelte:head>
	<title>{texts.en[kind]} · {texts.fr[kind]} | Reverse Academy</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main>
	<p class="status" aria-hidden="true">{$page.status}</p>
	<div class="languages">
		<section lang="en">
			<h1>{texts.en[kind]}</h1>
			<a href="{base}/en">{texts.en.home}</a>
		</section>
		<section lang="fr">
			<h1>{texts.fr[kind]}</h1>
			<a href="{base}/fr">{texts.fr.home}</a>
		</section>
	</div>
</main>

<style>
	main {
		max-width: var(--max-width-reading);
		margin: 0 auto;
		padding: var(--space-16) var(--space-6);
	}

	.status {
		margin: 0 0 var(--space-6);
		color: var(--accent);
		font-family: var(--font-heading);
		font-size: var(--text-hero);
		font-weight: 800;
		line-height: 1;
	}

	.languages {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
		gap: var(--space-8);
	}

	h1 {
		margin: 0;
		font-size: var(--text-xl);
	}

	a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		color: var(--accent-text);
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}
</style>
