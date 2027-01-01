<script lang="ts">
	import { onDestroy, onMount, tick } from 'svelte';
	import { afterNavigate, goto } from '$app/navigation';
	import { base } from '$app/paths';
	import SEOHead from '$components/shared/SEOHead.svelte';
	import CodeEditor from '$components/visite/CodeEditor.svelte';
	import CodeView from '$components/visite/CodeView.svelte';
	import Prose from '$components/visite/Prose.svelte';
	import RunReport from '$components/visite/RunReport.svelte';
	import { SOURCE_URL } from '$lib/links';
	import { controlText, COPY } from '$lib/visite/copy';
	import { EXERCISES, MAX_CODE, type ExerciseId } from '$lib/visite/exercises';
	import { judge, type Verdict } from '$lib/visite/judge';
	import { LoadError, Sandbox } from '$lib/visite/sandbox';
	import {
		emptyTour,
		holdRun,
		isRunHeld,
		loadTour,
		resetTour,
		saveChange,
		type SavedExercise
	} from '$lib/visite/storage';
	import type { PageData } from './$types';

	export let data: PageData;

	const SLOW_MS = 8_000;
	/** After a forced stop, the browser still needs a moment to give the memory back. */
	const SETTLE_MS = 3_000;

	interface Report {
		verdict: Verdict;
		code: string;
	}

	let tour = emptyTour();
	let interactive = false;
	let stored = true;
	let notice = '';
	let phase: 'idle' | 'loading' | 'slow' | 'running' | 'failed' = 'idle';
	let reports: Partial<Record<ExerciseId, Report>> = {};
	let crashed: Partial<Record<ExerciseId, true>> = {};
	/** The exercise whose run is noted in the storage. */
	let started: ExerciseId | null = null;
	let releaseRun = () => {};
	let settling: ReturnType<typeof setTimeout> | undefined;
	let failures: Partial<Record<ExerciseId, number>> = {};
	/** Code put aside by "restore", until the next edit. */
	let aside: Partial<Record<ExerciseId, string>> = {};
	let asking = false;
	let announcement = '';

	let sandbox: Sandbox | null = null;
	let heading: HTMLHeadingElement;
	let resultPanel: HTMLElement;
	let keepButton: HTMLButtonElement;
	let restartButton: HTMLButtonElement;

	$: t = COPY[data.locale];
	$: step = data.step;
	$: exercise = EXERCISES[step - 1];
	$: text = t.exercises[exercise.id];
	$: code = tour.exercises[exercise.id]?.code ?? exercise.code;
	$: report = reports[exercise.id];
	$: variant = tour.exercises[exercise.id]?.variant;
	$: repaired = tour.exercises[exercise.id]?.repaired ?? false;
	$: finished = EXERCISES.every(({ id }) => tour.exercises[id]?.repaired);
	$: marks =
		report?.verdict.kind === 'compile-error' && report.code === code
			? report.verdict.errors
			: [];
	$: busy = phase === 'loading' || phase === 'slow' || phase === 'running';
	$: here = `${base}/${data.locale}/visite`;

	function store(id?: ExerciseId, change?: Partial<SavedExercise>) {
		({ tour, available: stored } = saveChange(tour, { step, id, exercise: change }));
	}

	/** The last run judged another text: its lesson no longer goes with this one. */
	function write(id: ExerciseId, value: string) {
		store(id, { code: value, variant: undefined });
	}

	function edit(event: Event) {
		delete aside[exercise.id];
		aside = aside;
		write(exercise.id, (event.target as HTMLTextAreaElement).value);
	}

	function restore() {
		aside = { ...aside, [exercise.id]: code };
		write(exercise.id, exercise.code);
	}

	function undoRestore() {
		const previous = aside[exercise.id];
		delete aside[exercise.id];
		aside = aside;
		if (previous !== undefined) write(exercise.id, previous);
	}

	async function run() {
		if (busy || !interactive) return;
		const current = exercise;
		const source = code;
		notice = '';
		sandbox ??= new Sandbox();
		endRun();
		// Written before anything heavy: a program that fills the memory can bring the page down.
		started = current.id;
		releaseRun = holdRun();
		store(current.id, { code: source, running: true });

		let slow: ReturnType<typeof setTimeout> | undefined;
		try {
			if (!sandbox.loaded) {
				phase = 'loading';
				announcement = t.loading;
				slow = setTimeout(() => (phase = 'slow'), SLOW_MS);
				await sandbox.load();
				clearTimeout(slow);
			}
			phase = 'running';
			const verdict = judge(current, await sandbox.run(source, current));
			reports = { ...reports, [current.id]: { verdict, code: source } };
			const right = verdict.kind === 'repaired';
			// The code may have been edited during the run.
			const same = tour.exercises[current.id]?.code === source;
			// Nothing to write when the tour was started again meanwhile.
			if (started) {
				store(current.id, {
					repaired: right,
					variant: right && same ? verdict.variant : undefined
				});
			}
			if (verdict.kind === 'timeout') settling = setTimeout(endRun, SETTLE_MS);
			else endRun();
			if (!right) failures = { ...failures, [current.id]: (failures[current.id] ?? 0) + 1 };
			phase = 'idle';
			await tick();
			if (current === exercise) {
				announcement = summary(verdict);
				resultPanel.scrollIntoView({ block: 'nearest' });
			}
		} catch (error) {
			clearTimeout(slow);
			if (!(error instanceof LoadError)) throw error;
			endRun();
			phase = 'failed';
			announcement = t.loadFailed;
		}
	}

	/** Erases the note. Also when leaving on purpose: only a page that is killed keeps it. */
	function endRun() {
		clearTimeout(settling);
		if (started) store(started, { running: undefined });
		started = null;
		releaseRun();
	}

	/** A note left by a page that died: says so. The note of another tab still running is not ours. */
	async function findCrash() {
		const noted = EXERCISES.filter(({ id }) => tour.exercises[id]?.running);
		if (!noted.length || (await isRunHeld()) || started) return;
		notice = t.crashed;
		for (const { id } of noted) {
			crashed = { ...crashed, [id]: true };
			store(id, { running: undefined, repaired: false, variant: undefined });
		}
	}

	/** What a screen reader hears after a run; the full report stays readable in the panel. */
	function summary(verdict: Verdict): string {
		const plain = (value: string) => value.replaceAll('`', '');
		switch (verdict.kind) {
			case 'compile-error': {
				const [first] = verdict.errors;
				return `${t.refused(verdict.errors.length)}. ${t.line(first.line)}. ${plain(t.explain(first))}`;
			}
			case 'control':
				return `${t.notYet}. ${plain(controlText(t, exercise.id, verdict.control))}`;
			case 'runtime-error':
				return `${t.stopped}. ${verdict.message}`;
			case 'timeout':
				return `${t.timeout}. ${t.timeoutText}`;
			case 'output-limit':
				return `${t.outputLimit}. ${t.outputLimitText}`;
			case 'compiler-failure':
				return `${t.compilerFailure}. ${t.compilerFailureText}`;
			case 'wrong-output':
				return t.wrongOutput;
			case 'repaired':
				return `${t.repaired}. ${verdict.output}`;
		}
	}

	function shortcut(event: KeyboardEvent) {
		if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
			event.preventDefault();
			run();
		}
	}

	async function ask() {
		asking = true;
		await tick();
		keepButton.focus();
	}

	async function keep() {
		asking = false;
		await tick();
		restartButton.focus();
	}

	async function restart() {
		clearTimeout(settling);
		started = null;
		releaseRun();
		resetTour();
		tour = emptyTour();
		reports = {};
		failures = {};
		crashed = {};
		aside = {};
		asking = false;
		phase = 'idle';
		await goto(`${here}?n=1`, { noScroll: true });
		heading.focus();
		notice = announcement = t.restarted;
	}

	onMount(() => {
		const saved = loadTour();
		tour = saved.tour;
		stored = saved.available;
		interactive = true;
		if (Object.keys(tour.exercises).length) notice = t.resumed;
		const place = data.chosen ? step : tour.step;
		findCrash();
		if (place !== step) {
			goto(`${here}?n=${place}`, { replaceState: true, noScroll: true, keepFocus: true });
		}
	});

	afterNavigate(({ type }) => {
		asking = false;
		if (type === 'enter') return;
		if (phase === 'failed') phase = 'idle';
		// Only a tour already started remembers its place: a visit alone writes nothing.
		if (Object.keys(tour.exercises).length) store();
		if (type === 'link' || type === 'popstate') heading.focus();
	});

	onDestroy(() => {
		// Also runs on the server, where nothing has started.
		endRun();
		sandbox?.dispose();
	});
</script>

<svelte:window on:pagehide={endRun} />

<SEOHead locale={data.locale} title={t.title} description={t.intro} path="/visite" />

<div class="tour">
	<header>
		<h1>{t.title}</h1>
		<p>{t.intro}</p>
	</header>

	<nav aria-label={t.steps}>
		<ol>
			{#each EXERCISES as { id }, i}
				<li>
					<a
						href="{here}?n={i + 1}"
						aria-current={step === i + 1 ? 'step' : undefined}
						data-sveltekit-noscroll
						data-sveltekit-preload-data="off"
					>
						<span class="number" class:done={tour.exercises[id]?.repaired}>{i + 1}</span>
						<span class="name">{t.exercises[id].short}</span>
						{#if tour.exercises[id]?.repaired}<span class="state">{t.repaired}</span>{/if}
					</a>
				</li>
			{/each}
		</ol>
	</nav>

	<noscript><p class="notice">{t.noScript}</p></noscript>
	{#if !stored}
		<p class="notice">{t.storageBlocked}</p>
	{:else if notice}
		<p class="notice">{notice}</p>
	{/if}

	<section class="repair" aria-labelledby="repair-title">
		<div class="statement">
			<h2 id="repair-title" bind:this={heading} tabindex="-1">{text.title}</h2>
			<p><Prose text={text.scenario} /></p>
			<p id="task"><Prose text={text.task} /></p>
		</div>

		<div class="work">
			<div class="bench">
				<div class="file"><span>main.ts</span></div>
				{#key exercise.id}
					<CodeEditor
						value={code}
						label={t.editor}
						describedby="task"
						{marks}
						maxlength={MAX_CODE}
						readonly={!interactive}
						on:input={edit}
						on:keydown={shortcut}
					/>
				{/key}
				<div class="actions">
					<button class="run" on:click={run} disabled={!interactive} aria-disabled={busy}>
						{t.run}
					</button>
					<span class="shortcut">{t.shortcut}</span>
					{#if aside[exercise.id] !== undefined}
						<button class="quiet" on:click={undoRestore}>{t.undoReset}</button>
					{:else if code !== exercise.code}
						<button class="quiet" on:click={restore}>{t.reset}</button>
					{/if}
				</div>
				{#if code.length >= MAX_CODE}<p class="limit">{t.tooLong}</p>{/if}
			</div>

			{#if failures[exercise.id]}
				<details>
					<summary>{t.hint}</summary>
					<p><Prose text={text.hint} /></p>
				</details>
				{#if (failures[exercise.id] ?? 0) >= 2 && !repaired}
					<details>
						<summary>{t.solution}</summary>
						<pre class="solution"><CodeView code={exercise.solution} /></pre>
					</details>
				{/if}
			{/if}
		</div>

		<section class="report" aria-labelledby="result-title" aria-busy={busy} bind:this={resultPanel}>
			<h3 id="result-title">{t.result}</h3>
			{#if phase === 'loading'}
				<p class="wait">{t.loading}</p>
			{:else if phase === 'slow'}
				<p class="wait">{t.slow}</p>
			{:else if phase === 'running'}
				<p class="wait">{t.running}</p>
			{:else if phase === 'failed'}
				<p class="failed">{t.loadFailed}</p>
			{:else if report}
				<RunReport {t} id={exercise.id} verdict={report.verdict} code={report.code} />
			{:else if crashed[exercise.id]}
				<h3 class="crashed">{t.crashed}</h3>
				<p>{t.crashedText}</p>
			{:else if repaired && variant !== undefined}
				<RunReport
					{t}
					id={exercise.id}
					verdict={{ kind: 'repaired', output: exercise.outputs[variant], variant }}
					{code}
				/>
			{:else if repaired}
				<p class="empty">{t.changed}</p>
			{:else}
				<p class="empty">{t.empty}</p>
			{/if}
		</section>
	</section>

	<p class="visually-hidden" role="status">{announcement}</p>

	{#if finished}
		<section class="finished" aria-labelledby="finished-title">
			<h2 id="finished-title">{t.finished}</h2>
			<p>{t.finishedText}</p>
			<p><a href={SOURCE_URL}>{t.source}</a></p>
		</section>
	{/if}

	<footer>
		<div class="moves">
			{#if step > 1}
				<a href="{here}?n={step - 1}" data-sveltekit-noscroll>{t.previous}</a>
			{/if}
			{#if step < EXERCISES.length}
				<a
					class="next"
					class:ready={repaired}
					href="{here}?n={step + 1}"
					data-sveltekit-noscroll>{t.next}</a
				>
			{/if}
		</div>
		<p>{t.privacy}</p>
		{#if asking}
			<div class="question" role="group" aria-labelledby="question">
				<p id="question">{t.restartQuestion}</p>
				<button class="quiet" bind:this={keepButton} on:click={keep}>{t.restartNo}</button>
				<button class="quiet danger" on:click={restart}>{t.restartYes}</button>
			</div>
		{:else if Object.keys(tour.exercises).length}
			<button class="quiet" bind:this={restartButton} on:click={ask}>{t.restart}</button>
		{/if}
	</footer>
</div>

<style>
	.tour {
		max-width: var(--max-width-content);
		margin: 0 auto;
		padding: var(--space-6) var(--space-6) 0;
	}

	header p {
		max-width: 80ch;
		margin: var(--space-2) 0 0;
		color: var(--text-secondary);
	}

	h1 {
		margin: 0;
		font-size: var(--text-2xl);
	}

	nav {
		margin: var(--space-4) 0 var(--space-5);
		border-bottom: 1px solid var(--surface-subtle);
	}

	nav ol {
		display: flex;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	nav a {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-height: 48px;
		margin-bottom: -1px;
		padding: 0 var(--space-5) 0 0;
		border-bottom: 3px solid transparent;
		color: var(--text-secondary);
		font-size: var(--text-sm);
		font-weight: 500;
		text-decoration: none;
	}

	nav a:hover,
	nav a[aria-current] {
		color: var(--text-primary);
	}

	nav a[aria-current] {
		border-bottom-color: var(--accent);
	}

	.number {
		display: grid;
		place-items: center;
		flex: none;
		width: 1.75rem;
		height: 1.75rem;
		border: 1px solid currentColor;
		border-radius: 50%;
		font-family: var(--font-mono);
		font-size: var(--text-xs);
	}

	.number.done {
		border-color: var(--success);
		background: var(--success);
		color: var(--surface-0);
	}

	.state {
		color: var(--success);
		font-size: var(--text-xs);
	}

	.notice {
		margin: 0 0 var(--space-6);
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-sm);
		background: var(--surface-1);
		font-size: var(--text-sm);
	}

	.repair {
		display: grid;
		gap: var(--space-6);
	}

	.statement p {
		max-width: 65ch;
		margin: var(--space-2) 0 0;
	}

	h2 {
		margin: 0;
		font-size: var(--text-xl);
		scroll-margin-top: 6rem;
	}

	h2:focus {
		outline: none;
	}

	.work {
		min-width: 0;
	}

	.bench {
		overflow: hidden;
		border: 1px solid var(--surface-subtle);
		border-radius: var(--radius-md);
	}

	.file {
		display: flex;
		padding: var(--space-2) var(--space-4);
		border-bottom: 1px solid var(--surface-subtle);
		background: var(--surface-1);
	}

	.file span {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--text-secondary);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2) var(--space-4);
		padding: var(--space-3) var(--space-4);
		border-top: 1px solid var(--surface-subtle);
		background: var(--surface-1);
	}

	button {
		min-height: 44px;
		font-family: var(--font-body);
		cursor: pointer;
	}

	.run {
		padding: 0 var(--space-6);
		border: 0;
		border-radius: var(--radius-sm);
		background: var(--accent);
		color: var(--text-inverse);
		font-size: var(--text-base);
		font-weight: 600;
	}

	.run:hover {
		background: var(--accent-hover);
	}

	.run:disabled,
	.run[aria-disabled='true'] {
		opacity: 0.6;
		cursor: default;
	}

	.shortcut {
		color: var(--text-tertiary);
		font-size: var(--text-xs);
	}

	@media (max-width: 599px), (pointer: coarse) {
		.shortcut {
			display: none;
		}
	}

	.quiet {
		padding: 0;
		border: 0;
		background: none;
		color: var(--text-secondary);
		font-size: var(--text-sm);
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	.quiet:hover {
		color: var(--text-primary);
	}

	.danger {
		color: var(--error);
	}

	.actions .quiet {
		margin-left: auto;
	}

	.limit {
		margin: 0;
		padding: 0 var(--space-4) var(--space-3);
		background: var(--surface-1);
		font-size: var(--text-sm);
	}

	details {
		margin-top: var(--space-2);
	}

	summary {
		display: list-item;
		width: fit-content;
		padding: var(--space-3) 0;
		color: var(--text-secondary);
		font-size: var(--text-sm);
		cursor: pointer;
	}

	details p {
		margin: 0 0 var(--space-2);
	}

	.solution {
		--gutter: 2.75rem;
		margin: 0;
		padding-block: var(--space-3);
		border-radius: var(--radius-sm);
		background: var(--code-bg);
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.report {
		min-width: 0;
		scroll-margin: 5rem 0 var(--space-4);
	}

	#result-title {
		margin: 0;
		padding: var(--space-2) 0;
		color: var(--text-secondary);
		font-family: var(--font-body);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0;
	}

	.report p {
		max-width: 60ch;
		margin: 0;
	}

	.empty,
	.wait {
		color: var(--text-secondary);
	}

	.failed,
	.crashed {
		color: var(--error);
	}

	.crashed {
		margin: 0 0 var(--space-3);
		font-size: var(--text-lg);
	}

	.finished {
		margin-top: var(--space-12);
		padding: var(--space-6);
		border-radius: var(--radius-md);
		background: var(--surface-1);
	}

	.finished p {
		max-width: 65ch;
		margin: var(--space-2) 0 0;
	}

	.finished a {
		color: var(--accent-text);
		text-decoration: underline;
	}

	footer {
		display: grid;
		justify-items: start;
		gap: var(--space-4);
		margin-top: var(--space-8);
		padding-top: var(--space-6);
		border-top: 1px solid var(--surface-subtle);
		color: var(--text-secondary);
		font-size: var(--text-sm);
	}

	footer p {
		margin: 0;
	}

	.moves {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-4);
		width: 100%;
	}

	.moves a {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		color: var(--text-primary);
		font-size: var(--text-base);
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	.moves .next {
		margin-left: auto;
	}

	.moves .ready {
		padding: 0 var(--space-5);
		border-radius: var(--radius-sm);
		background: var(--accent);
		color: var(--text-inverse);
		font-weight: 600;
		text-decoration: none;
	}

	.question {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2) var(--space-5);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	@media (max-width: 599px) {
		.tour {
			padding: var(--space-6) var(--space-4) 0;
		}

		nav li {
			flex: 1;
		}

		nav a {
			flex-direction: column;
			align-items: flex-start;
			gap: var(--space-1);
			padding: var(--space-2) var(--space-2) var(--space-2) 0;
			line-height: 1.3;
		}
	}

	@media (min-width: 960px) {
		.repair {
			grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
			column-gap: var(--space-12);
		}

		.statement {
			grid-column: 1 / -1;
		}

		.report {
			position: sticky;
			top: 5.5rem;
			align-self: start;
		}
	}
</style>
