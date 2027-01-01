<script lang="ts">
	import { browser } from '$app/environment';
	import { setLocale } from '$stores/locale';
	import SkipLink from '$components/ui/SkipLink.svelte';
	import Navbar from '$components/ui/Navbar.svelte';
	import Footer from '$components/ui/Footer.svelte';
	import type { LayoutData } from './$types';

	export let data: LayoutData;

	$: setLocale(data.locale);
	// The server writes it first (hooks.server.ts); this follows a change of language.
	$: if (browser) document.documentElement.lang = data.locale;
</script>

<SkipLink />

<Navbar />

<main id="main-content" tabindex="-1">
	<slot />
</main>

<Footer />

<style>
	main {
		min-height: calc(100vh - 160px);
		outline: none;
	}

	main:focus {
		outline: none;
	}
</style>
