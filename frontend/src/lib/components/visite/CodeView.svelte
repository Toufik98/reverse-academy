<script lang="ts">
	import { highlight, type Mark } from '$lib/visite/highlight';

	export let code: string;
	export let marks: Mark[] = [];
	/** Shows only these lines, first and last included. */
	export let from = 1;
	export let to = Infinity;

	$: lines = highlight(code, marks)
		.map((pieces, i) => ({ pieces, number: i + 1 }))
		.filter(({ number }) => number >= from && number <= to);
	$: marked = new Set(marks.map(({ line }) => line));
</script>

{#each lines as { pieces, number } (number)}
	<span class="line" class:marked={marked.has(number)} data-line={number}
		>{#each pieces as piece}<span class={piece.kind} class:error={piece.marked}>{piece.text}</span
			>{:else}{'\u200b'}{/each}</span
	>
{/each}

<style>
	.line {
		position: relative;
		display: block;
		padding: 0 var(--space-3) 0 var(--gutter);
		font: inherit;
	}

	.line::before {
		content: attr(data-line);
		position: absolute;
		left: 0;
		width: calc(var(--gutter) - var(--space-3));
		text-align: right;
		color: var(--text-tertiary);
		user-select: none;
	}

	.marked {
		background: var(--error-muted);
	}

	.marked::before {
		color: var(--error);
	}

	.line span {
		font: inherit;
		color: var(--text-primary);
	}

	.line .comment {
		color: var(--code-comment);
	}

	.line .string {
		color: var(--code-string);
	}

	.line .keyword {
		color: var(--code-keyword);
	}

	.line .type {
		color: var(--code-type);
	}

	.line .number {
		color: var(--code-function);
	}

	.line .error {
		text-decoration: underline wavy var(--error) 1.5px;
		text-underline-offset: 0.25em;
	}
</style>
