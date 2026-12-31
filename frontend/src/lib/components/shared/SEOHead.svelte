<script lang="ts">
	import { base } from '$app/paths';
	import { page } from '$app/stores';
	import type { SupportedLocale } from '$types/i18n';
	import { locale as currentLocale } from '$stores/locale';

	export let locale: SupportedLocale | undefined = undefined;
	export let title = 'Reverse Academy';
	export let description = '';
	/** Path of the page after the language, for example "/visite". */
	export let path = '';
	export let noindex = false;

	const defaults = {
		en: 'Three small broken programs to repair in the browser, to understand what the compiler says.',
		fr: 'Trois petits programmes cassés à réparer dans le navigateur, pour comprendre ce que dit le compilateur.'
	};

	$: lang = locale ?? $currentLocale;
	$: site = $page.url.origin + base;
	$: suffix = path === '/' ? '' : path;
	$: address = `${site}/${lang}${suffix}`;
	$: text = description || defaults[lang];
	$: fullTitle = title.includes('Reverse Academy') ? title : `${title} | Reverse Academy`;
</script>

<svelte:head>
	<title>{fullTitle}</title>
	<meta name="description" content={text} />
	{#if noindex}
		<meta name="robots" content="noindex" />
	{:else}
		<link rel="canonical" href={address} />
		<link rel="alternate" hreflang="en" href="{site}/en{suffix}" />
		<link rel="alternate" hreflang="fr" href="{site}/fr{suffix}" />
	{/if}

	<meta property="og:title" content={fullTitle} />
	<meta property="og:description" content={text} />
	<meta property="og:type" content="website" />
	<meta property="og:url" content={address} />
	<meta property="og:locale" content={lang === 'fr' ? 'fr_FR' : 'en_US'} />
</svelte:head>
