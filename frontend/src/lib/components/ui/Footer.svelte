<script lang="ts">
	import { SOURCE_URL } from '$lib/links';
	import { locale } from '$stores/locale';
</script>

<footer class="footer">
	<div class="footer-inner">
		<p>
			<b>Reverse Academy</b>
			{$locale === 'fr' ? 'Prototype pour apprendre en réparant.' : 'A prototype for learning by repairing.'}
		</p>
		<a href={SOURCE_URL}>{$locale === 'fr' ? 'Code source' : 'Source code'}</a>
	</div>
</footer>

<style>
	.footer {
		margin-top: var(--space-16);
		border-top: 1px solid var(--surface-subtle);
	}

	.footer-inner {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0 var(--space-6);
		max-width: var(--max-width-content);
		margin: 0 auto;
		padding: var(--space-4) var(--space-6);
		color: var(--text-secondary);
		font-size: var(--text-sm);
	}

	p {
		margin: 0;
	}

	a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		color: inherit;
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	a:hover {
		color: var(--text-primary);
	}

	@media (max-width: 599px) {
		.footer-inner {
			padding-inline: var(--space-4);
		}
	}
</style>
