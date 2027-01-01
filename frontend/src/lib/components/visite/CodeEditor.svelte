<script lang="ts">
	import type { Mark } from '$lib/visite/highlight';
	import CodeView from './CodeView.svelte';

	export let value: string;
	export let label: string;
	export let describedby: string | undefined = undefined;
	export let marks: Mark[] = [];
	export let maxlength: number;
	/** True until the page is interactive, so that nothing typed is lost. */
	export let readonly = false;
</script>

<!--
	A plain text area, so typing, undo, screen readers and phone keyboards work as usual, and Tab
	leaves it. The coloured copy lies under it with the same metrics: long lines wrap in both.
-->
<div class="editor">
	<div class="copy" aria-hidden="true"><CodeView code={value} {marks} /></div>
	<textarea
		bind:value
		on:input
		on:keydown
		{readonly}
		{maxlength}
		aria-label={label}
		aria-describedby={describedby}
		spellcheck="false"
		autocomplete="off"
		autocapitalize="off"
		{...{ autocorrect: 'off' }}
	></textarea>
</div>

<style>
	.editor {
		--gutter: 2.75rem;
		display: grid;
		background: var(--code-bg);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		line-height: 1.65;
		tab-size: 2;
	}

	/* Below 16px, phones zoom into the field. */
	@media (max-width: 599px), (pointer: coarse) {
		.editor {
			--gutter: 2.25rem;
			font-size: 1rem;
		}
	}

	.copy,
	textarea {
		grid-area: 1 / 1;
		min-width: 0;
		padding-block: var(--space-3);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
		font: inherit;
		letter-spacing: 0;
	}

	textarea {
		display: block;
		width: 100%;
		height: 100%;
		margin: 0;
		padding-inline: var(--gutter) var(--space-3);
		border: 0;
		border-radius: 0;
		background: transparent;
		color: transparent;
		-webkit-text-fill-color: transparent;
		caret-color: var(--accent);
		overflow: hidden;
		resize: none;
	}

	textarea:focus-visible {
		outline: 2px solid var(--accent);
		outline-offset: -2px;
	}

	textarea::selection {
		background: color-mix(in srgb, var(--accent) 35%, transparent);
	}

	@media (forced-colors: active) {
		.copy {
			visibility: hidden;
		}

		textarea {
			color: CanvasText;
			-webkit-text-fill-color: CanvasText;
		}
	}
</style>
