<script lang="ts">
	import { base } from '$app/paths';
	import SEOHead from '$components/shared/SEOHead.svelte';
	import CodeView from '$components/visite/CodeView.svelte';
	import Prose from '$components/visite/Prose.svelte';
	import { COPY } from '$lib/visite/copy';
	import { EXERCISES, FIRST_ERROR } from '$lib/visite/exercises';
	import { frenchSpaces } from '$lib/visite/french-spaces';
	import type { PageData } from './$types';

	export let data: PageData;

	const copy = {
		en: {
			title: 'Learn by repairing.',
			lead: 'You run a small broken program. You read the error, repair the code, then see why it works.',
			action: 'Start the tour',
			terms: 'Three TypeScript repairs. No account, nothing to install.',
			caption: 'The first program of the tour, and what the compiler says about it.',
			repairs: 'The three repairs',
			state: 'Where the project stands',
			prototype: 'Reverse Academy is a prototype.',
			open: 'Open',
			openText: 'The guided tour. The code runs in your browser.',
			written: 'Written, not open yet',
			writtenText:
				'Five full paths, in English and in French: TypeScript, Python, SQL, Rust and REST APIs.',
			absent: 'Not available',
			absentText: 'Accounts. There is nothing to sign up for.'
		},
		fr: frenchSpaces({
			title: 'Apprendre en réparant.',
			lead: "Vous lancez un petit programme cassé. Vous lisez l'erreur, vous réparez le code, puis vous voyez pourquoi il marche.",
			action: 'Commencer la visite',
			terms: 'Trois réparations en TypeScript. Aucun compte, rien à installer.',
			caption: 'Le premier programme de la visite, et ce que le compilateur en dit.',
			repairs: 'Les trois réparations',
			state: 'Où en est le projet',
			prototype: 'Reverse Academy est un prototype.',
			open: 'Ouvert',
			openText: "La visite guidée. Le code s'exécute dans votre navigateur.",
			written: 'Écrit, pas encore ouvert',
			writtenText:
				'Cinq parcours complets, en français et en anglais : TypeScript, Python, SQL, Rust et API REST.',
			absent: 'Absent',
			absentText: "Les comptes. Il n'y a rien à quoi s'inscrire."
		})
	};

	const [first] = EXERCISES;

	$: t = copy[data.locale];
	$: tour = `${base}/${data.locale}/visite`;
	$: exercises = COPY[data.locale].exercises;
</script>

<SEOHead locale={data.locale} />

<div class="home">
	<section class="opening">
		<div>
			<h1>{t.title}</h1>
			<p class="lead">{t.lead}</p>
			<a class="start" href={tour}>{t.action}</a>
			<p class="terms">{t.terms}</p>
		</div>

		<figure>
			<pre><CodeView code={first.code} marks={[FIRST_ERROR]} from={6} /></pre>
			<p class="message" lang="en">{FIRST_ERROR.message} <span>TS{FIRST_ERROR.code}</span></p>
			<figcaption>{t.caption}</figcaption>
		</figure>
	</section>

	<section aria-labelledby="repairs">
		<h2 id="repairs">{t.repairs}</h2>
		<ol>
			{#each EXERCISES as { id }, i}
				<li>
					<a href="{tour}?n={i + 1}">{exercises[id].title}</a>
					<p><Prose text={exercises[id].scenario} /></p>
				</li>
			{/each}
		</ol>
	</section>

	<section aria-labelledby="state">
		<h2 id="state">{t.state}</h2>
		<p>{t.prototype}</p>
		<dl>
			<div>
				<dt>{t.open}</dt>
				<dd>{t.openText}</dd>
			</div>
			<div>
				<dt>{t.written}</dt>
				<dd>{t.writtenText}</dd>
			</div>
			<div>
				<dt>{t.absent}</dt>
				<dd>{t.absentText}</dd>
			</div>
		</dl>
	</section>
</div>

<style>
	.home {
		display: grid;
		gap: var(--space-16);
		max-width: var(--max-width-content);
		margin: 0 auto;
		padding: var(--space-16) var(--space-6) 0;
	}

	.home > section {
		min-width: 0;
	}

	.opening {
		display: grid;
		gap: var(--space-8);
	}

	h1 {
		margin: 0;
		font-size: var(--text-hero);
		line-height: 1.05;
	}

	h2 {
		margin: 0 0 var(--space-4);
		font-size: var(--text-xl);
	}

	.lead {
		max-width: 34ch;
		margin: var(--space-5) 0 var(--space-6);
		font-size: var(--text-lg);
		line-height: 1.5;
	}

	.start {
		display: inline-flex;
		align-items: center;
		min-height: 52px;
		padding: 0 var(--space-8);
		border-radius: var(--radius-sm);
		background: var(--accent);
		color: var(--text-inverse);
		font-weight: 600;
		text-decoration: none;
	}

	.start:hover {
		background: var(--accent-hover);
	}

	.terms,
	figcaption {
		margin: var(--space-3) 0 0;
		color: var(--text-secondary);
		font-size: var(--text-sm);
	}

	figure {
		min-width: 0;
		margin: 0;
	}

	pre {
		--gutter: 2.75rem;
		margin: 0;
		padding-block: var(--space-4);
		border-radius: var(--radius-md) var(--radius-md) 0 0;
		background: var(--code-bg);
		line-height: 1.65;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.message {
		margin: 0;
		padding: var(--space-3) var(--space-4);
		border-radius: 0 0 var(--radius-md) var(--radius-md);
		background: var(--error-muted);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		line-height: 1.55;
	}

	.message span {
		font: inherit;
		color: var(--text-secondary);
	}

	ol {
		display: grid;
		gap: var(--space-5) var(--space-8);
		margin: 0;
		padding: 0;
		list-style: none;
		counter-reset: repair;
	}

	li {
		display: grid;
		grid-template-columns: auto 1fr;
		align-content: start;
		column-gap: var(--space-3);
		counter-increment: repair;
	}

	li::before {
		content: counter(repair);
		font-family: var(--font-mono);
		color: var(--text-secondary);
		line-height: 44px;
	}

	li a {
		display: flex;
		align-items: center;
		min-height: 44px;
		font-weight: 600;
		text-decoration: underline;
		text-decoration-color: var(--accent);
		text-underline-offset: 0.25em;
	}

	li p {
		grid-column: 2;
		margin: 0;
		color: var(--text-secondary);
	}

	dl {
		display: grid;
		gap: var(--space-4) var(--space-8);
		margin: var(--space-4) 0 0;
	}

	section > p {
		margin: 0;
	}

	dt {
		font-weight: 600;
	}

	dd {
		margin: 0;
		color: var(--text-secondary);
	}

	@media (max-width: 599px) {
		.home {
			gap: var(--space-12);
			padding: var(--space-8) var(--space-4) 0;
		}
	}

	@media (min-width: 960px) {
		.opening {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
			align-items: center;
			gap: var(--space-12);
		}

		ol,
		dl {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
