<script lang="ts">
	import { controlText, type TourCopy } from '$lib/visite/copy';
	import type { ExerciseId } from '$lib/visite/exercises';
	import type { Verdict } from '$lib/visite/judge';
	import CodeView from './CodeView.svelte';
	import Prose from './Prose.svelte';

	export let t: TourCopy;
	export let id: ExerciseId;
	export let verdict: Verdict;
	/** The code that was run, not the one being edited since. */
	export let code: string;

	const MAX_OTHERS = 3;

	$: errors = verdict.kind === 'compile-error' ? verdict.errors : [];
	$: [first, ...others] = errors;
	$: usesAny = /\bany\b/.test(code);
</script>

{#if verdict.kind === 'compile-error'}
	<h3 class="bad">{t.refused(errors.length)}</h3>

	<figure>
		<figcaption>{t.line(first.line)}</figcaption>
		<pre class="excerpt"><CodeView {code} marks={[first]} from={first.line} to={first.line} /></pre>
		<p class="message" lang="en">{first.message} <span>TS{first.code}</span></p>
	</figure>

	<h4>{t.meaning}</h4>
	<p class="explanation"><Prose text={t.explain(first)} /></p>

	{#if others.length}
		<h4>{t.otherErrors}</h4>
		<ul>
			{#each others.slice(0, MAX_OTHERS) as error}
				<li><b>{t.line(error.line)}.</b> <Prose text={t.explain(error)} /></li>
			{/each}
			{#if others.length > MAX_OTHERS}<li>+ {others.length - MAX_OTHERS}</li>{/if}
		</ul>
	{/if}
{:else if verdict.kind === 'runtime-error'}
	<h3 class="bad">{t.stopped}</h3>
	<p class="message boxed" lang="en">{verdict.message}</p>
	<p class="explanation">{t.stoppedText} {#if usesAny}<Prose text={t.anyNote} />{/if}</p>
{:else if verdict.kind === 'timeout'}
	<h3 class="bad">{t.timeout}</h3>
	<p class="explanation">{t.timeoutText}</p>
{:else if verdict.kind === 'output-limit'}
	<h3 class="bad">{t.outputLimit}</h3>
	<p class="explanation">{t.outputLimitText}</p>
{:else if verdict.kind === 'compiler-failure'}
	<h3 class="bad">{t.compilerFailure}</h3>
	<p class="explanation">{t.compilerFailureText}</p>
{:else if verdict.kind === 'wrong-output'}
	<h3 class="bad">{t.wrongOutput}</h3>
{:else if verdict.kind === 'control'}
	<h3 class="bad">{t.notYet}</h3>
	<p class="explanation"><Prose text={controlText(t, id, verdict.control)} /></p>
{:else}
	<h3 class="good">{t.repaired}</h3>
{/if}

{#if 'output' in verdict && (verdict.output || verdict.kind === 'wrong-output')}
	<h4>{t.printed}</h4>
	{#if verdict.output.trim()}
		<!-- svelte-ignore a11y-no-noninteractive-tabindex -->
		<pre class="output" tabindex="0" aria-label={t.printed}>{verdict.output}</pre>
	{:else}
		<p class="nothing">{t.nothing}</p>
	{/if}
{/if}

{#if verdict.kind === 'control' && verdict.again}
	<h4>{t.again}</h4>
	<pre class="output">{verdict.again.output.trim() || t.nothing}</pre>
	<h4>{t.wanted}</h4>
	<pre class="output">{verdict.again.expected}</pre>
{/if}

{#if verdict.kind === 'wrong-output'}
	<h4>{t.wanted}</h4>
	<pre class="output">{verdict.expected}</pre>
{/if}

{#if verdict.kind === 'repaired'}
	<h4>{t.why}</h4>
	<p class="explanation"><Prose text={t.exercises[id].lessons[verdict.variant]} /></p>
{/if}

<style>
	h3 {
		margin: 0 0 var(--space-4);
		font-size: var(--text-lg);
	}

	.bad {
		color: var(--error);
	}

	.good {
		color: var(--success);
	}

	.good::first-letter {
		text-transform: uppercase;
	}

	h4 {
		margin: var(--space-5) 0 var(--space-1);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 600;
		letter-spacing: 0;
		color: var(--text-secondary);
	}

	figure {
		margin: 0;
	}

	figcaption {
		margin-bottom: var(--space-1);
		font-size: var(--text-sm);
		color: var(--text-secondary);
	}

	pre {
		margin: 0;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.excerpt {
		--gutter: 2.75rem;
		padding-block: var(--space-2);
		background: var(--code-bg);
		border-radius: var(--radius-sm) var(--radius-sm) 0 0;
	}

	.message {
		margin: 0;
		padding: var(--space-3);
		border-radius: 0 0 var(--radius-sm) var(--radius-sm);
		background: var(--error-muted);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		line-height: 1.55;
		white-space: pre-line;
		overflow-wrap: anywhere;
	}

	.message span {
		font: inherit;
		color: var(--text-secondary);
	}

	.boxed {
		border-radius: var(--radius-sm);
	}

	.explanation {
		margin: 0;
		max-width: 60ch;
		line-height: 1.6;
	}

	.boxed + .explanation {
		margin-top: var(--space-4);
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: var(--text-sm);
		line-height: 1.55;
	}

	li + li {
		margin-top: var(--space-2);
	}

	.output {
		max-height: 14rem;
		overflow: auto;
		padding: var(--space-3);
		border-radius: var(--radius-sm);
		background: var(--code-bg);
	}

	.nothing {
		margin: 0;
		font-style: italic;
		color: var(--text-secondary);
	}
</style>
