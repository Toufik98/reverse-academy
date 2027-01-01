<script lang="ts">
	import { base } from '$app/paths';
	import { page } from '$app/stores';
	import { Monitor, Moon, Sun } from 'lucide-svelte';
	import { getAlternateLocale, switchLocale } from '$lib/i18n';
	import { locale } from '$stores/locale';
	import { theme } from '$stores/theme';

	const copy = {
		en: {
			nav: 'Main navigation',
			home: 'home',
			tour: 'Guided tour',
			language: 'Lire en français',
			theme: 'Colours: ',
			system: 'as on this device',
			light: 'light',
			dark: 'dark'
		},
		fr: {
			nav: 'Navigation principale',
			home: 'accueil',
			tour: 'Visite guidée',
			language: 'Read in English',
			theme: 'Couleurs : ',
			system: "comme l'appareil",
			light: 'claires',
			dark: 'sombres'
		}
	};
	const nextTheme = { system: 'light', light: 'dark', dark: 'system' } as const;
	const icons = { system: Monitor, light: Sun, dark: Moon };

	$: t = copy[$locale];
	$: altLocale = getAlternateLocale($locale);
	$: tour = `${base}/${$locale}/visite`;
</script>

<nav class="navbar" aria-label={t.nav}>
	<div class="navbar-inner">
		<a href="{base}/{$locale}" class="logo">
			<span class="logo-mark">RA</span>
			<span class="logo-text">Reverse Academy</span><span class="visually-hidden">, {t.home}</span>
		</a>

		<div class="nav-actions">
			<a href={tour} class="nav-link" aria-current={$page.url.pathname === tour ? 'page' : undefined}>
				{t.tour}
			</a>
			<a
				href={switchLocale($page.url, base, altLocale)}
				class="nav-action"
				hreflang={altLocale}
				lang={altLocale}
				aria-label="{altLocale.toUpperCase()}, {t.language}"
				data-sveltekit-noscroll
			>
				{altLocale.toUpperCase()}
			</a>
			<button
				class="nav-action"
				on:click={() => theme.update((current) => nextTheme[current])}
				aria-label="{t.theme}{t[$theme]}"
			>
				<svelte:component this={icons[$theme]} size={18} strokeWidth={1.5} aria-hidden="true" />
			</button>
		</div>
	</div>
</nav>

<style>
	.navbar {
		position: sticky;
		top: 0;
		z-index: 50;
		background: var(--surface-0);
		border-bottom: 1px solid var(--surface-subtle);
	}

	.navbar-inner {
		max-width: var(--max-width-content);
		margin: 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-2) var(--space-6);
		gap: var(--space-4);
	}

	.logo {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 44px;
		text-decoration: none;
	}

	.logo-mark {
		font-family: var(--font-display);
		font-weight: 800;
		font-size: var(--text-lg);
		color: var(--accent);
	}

	.logo-text {
		font-weight: 600;
		font-size: var(--text-sm);
		color: var(--text-secondary);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.nav-actions {
		display: flex;
		align-items: center;
	}

	.nav-link,
	.nav-action {
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 44px;
		min-height: 44px;
		padding: 0 var(--space-3);
		border: 0;
		border-radius: var(--radius-sm);
		background: none;
		color: var(--text-secondary);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
		text-decoration: none;
		cursor: pointer;
	}

	.nav-link:hover,
	.nav-link[aria-current],
	.nav-action:hover {
		color: var(--text-primary);
	}

	@media (max-width: 599px) {
		.navbar-inner {
			padding: var(--space-1) var(--space-2) var(--space-1) var(--space-4);
		}

		.logo-text {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}
</style>
