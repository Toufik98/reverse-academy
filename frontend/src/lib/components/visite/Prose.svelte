<script lang="ts">
	/** Text whose parts between backticks are code. */
	export let text: string;

	$: parts = text.split('`');
</script>

{#each parts as part, i}{#if i % 2}<code>{part}</code>{:else}{part}{/if}{/each}

<style>
	code {
		border-radius: 4px;
		color: var(--text-primary);
		/* A name stays whole, a longer piece may wrap. */
		overflow-wrap: anywhere;
	}
</style>
