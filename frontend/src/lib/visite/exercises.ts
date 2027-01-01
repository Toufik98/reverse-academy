/**
 * The three repairs of the guided tour, taken from the English
 * "TypeScript Error Detective" path (steps 1, 3 and 13) and completed so that
 * each program prints something.
 *
 * An answer is judged on what the compiler says, on what the program prints, on
 * the controls below, and on what it prints again with other data. The text of
 * the answer is never compared.
 */

export type ExerciseId = 'argument' | 'property' | 'partial';

/** A line added after the learner's code, which must compile or must not. */
export interface Control {
	id: string;
	code: string;
	expect: 'accepted' | 'refused';
}

/** The program run again with other people, so that an output written by hand shows. */
export interface Replay {
	/** Fields of the data: the value in the first program, and the one that replaces it. */
	data: readonly { field: string; from: string | number; to: string | number }[];
	/** What must be printed then, in the same order as `Exercise.outputs`. */
	outputs: string[];
	/** Lines added at the end, and what they must print. */
	probe?: { code: string; output: string };
}

export interface Exercise {
	id: ExerciseId;
	/** The function of the program. Controls call it by this name. */
	uses: string;
	/** Broken program shown first. Code stays in English in both languages. */
	code: string;
	/** Outputs that prove the repair. */
	outputs: string[];
	controls: Control[];
	replay: Replay;
	/** One possible repair, shown on request after two failed runs. */
	solution: string;
}

const argument = `interface User {
  id: number;
  name: string;
}

function formatWelcome(displayName: string): string {
  return \`Welcome back, \${displayName.trim()}!\`;
}

const user: User = { id: 42, name: 'Alice' };

console.log(formatWelcome(user.id));`;

const property = `interface User {
  name: string;
  email: string;
}

function renderProfile(user: User): string {
  const phone = user.phone ?? 'no phone';
  return \`\${user.name}, \${user.email}, \${phone}\`;
}

const alice: User = {
  name: 'Alice',
  email: 'alice@example.com',
  phone: '555-0100'
};
const bob: User = {
  name: 'Bob',
  email: 'bob@example.com'
};

console.log(renderProfile(alice));
console.log(renderProfile(bob));`;

const partial = `interface User {
  name: string;
  email: string;
  bio: string;
}

function updateUser(user: User, changes: User): User {
  return { ...user, ...changes };
}

const alice: User = {
  name: 'Alice',
  email: 'old@example.com',
  bio: 'Gardener'
};

const updated = updateUser(alice, {
  email: 'new@example.com'
});

console.log(\`\${updated.name}, \${updated.email}\`);`;

const WHOLE_USER = `{ name: 'Zoe', email: 'zoe@example.com', bio: 'Cook' }`;

export const EXERCISES: readonly Exercise[] = [
	{
		id: 'argument',
		uses: 'formatWelcome',
		code: argument,
		outputs: ['Welcome back, Alice!', 'Welcome back, 42!'],
		controls: [
			{ id: 'text', code: `formatWelcome('Zoe');`, expect: 'accepted' },
			{ id: 'number', code: `formatWelcome(42);`, expect: 'refused' }
		],
		replay: {
			data: [
				{ field: 'id', from: 42, to: 7 },
				{ field: 'name', from: 'Alice', to: 'Zoe' }
			],
			outputs: ['Welcome back, Zoe!', 'Welcome back, 7!']
		},
		solution: argument.replace('formatWelcome(user.id)', 'formatWelcome(user.name)')
	},
	{
		id: 'property',
		uses: 'renderProfile',
		code: property,
		outputs: ['Alice, alice@example.com, 555-0100\nBob, bob@example.com, no phone'],
		controls: [
			{
				id: 'without',
				code: `renderProfile({ name: 'Zoe', email: 'zoe@example.com' });`,
				expect: 'accepted'
			},
			{
				id: 'with',
				code: `renderProfile({ name: 'Zoe', email: 'zoe@example.com', phone: '555-0101' });`,
				expect: 'accepted'
			},
			{
				id: 'wrong-type',
				code: `renderProfile({ name: 'Zoe', email: 'zoe@example.com', phone: false });`,
				expect: 'refused'
			},
			{
				id: 'unknown-field',
				code: `renderProfile({ name: 'Zoe', email: 'zoe@example.com', fone: '555-0101' });`,
				expect: 'refused'
			},
			{ id: 'whole', code: `renderProfile({ phone: '555-0101' });`, expect: 'refused' }
		],
		replay: {
			data: [
				{ field: 'name', from: 'Alice', to: 'Zoe' },
				{ field: 'email', from: 'alice@example.com', to: 'zoe@example.com' },
				{ field: 'phone', from: '555-0100', to: '555-0199' },
				{ field: 'name', from: 'Bob', to: 'Max' },
				{ field: 'email', from: 'bob@example.com', to: 'max@example.com' }
			],
			outputs: ['Zoe, zoe@example.com, 555-0199\nMax, max@example.com, no phone']
		},
		solution: property.replace('  email: string;\n', '  email: string;\n  phone?: string;\n')
	},
	{
		id: 'partial',
		uses: 'updateUser',
		code: partial,
		outputs: ['Alice, new@example.com'],
		controls: [
			{
				id: 'other-field',
				code: `updateUser(${WHOLE_USER}, { name: 'Max', bio: 'Pilot' });`,
				expect: 'accepted'
			},
			{
				id: 'wrong-type',
				code: `updateUser(${WHOLE_USER}, { email: false });`,
				expect: 'refused'
			},
			{ id: 'unknown-field', code: `updateUser(${WHOLE_USER}, { nmae: 'Max' });`, expect: 'refused' },
			// A generic function takes `{ name }` alone, but then refuses an email.
			{
				id: 'start',
				code: `updateUser({ name: 'Zoe' }, { email: 'zoe@example.com' });`,
				expect: 'refused'
			},
			{ id: 'user', code: `const control: User = { name: 'Zoe' };`, expect: 'refused' },
			{
				id: 'whole',
				code: `async () => { const control = await updateUser(${WHOLE_USER}, {}); [control.name, control.email, control.bio].map((text) => text.trim()); };`,
				expect: 'accepted'
			}
		],
		replay: {
			data: [
				{ field: 'name', from: 'Alice', to: 'Zoe' },
				{ field: 'email', from: 'new@example.com', to: 'zoe@example.com' }
			],
			outputs: ['Zoe, zoe@example.com'],
			probe: {
				code: `(async () => {
const max = await updateUser({ name: 'Max', email: 'max@example.com', bio: 'Cook' }, { name: 'Maxine', bio: 'Pilot' });
console.log(max.name + ', ' + max.email + ', ' + max.bio);
})().catch(() => {});`,
				output: 'Maxine, max@example.com, Pilot'
			}
		},
		solution: partial.replace('changes: User', 'changes: Partial<User>')
	}
];

/** What the compiler says about the first program. Checked by exercises.test.ts. */
export const FIRST_ERROR = {
	line: 12,
	column: 27,
	length: 7,
	code: 2345,
	message: "Argument of type 'number' is not assignable to parameter of type 'string'."
} as const;

export const MAX_CODE = 5_000;
export const MAX_OUTPUT = 10_000;
/** For the program alone: the shorter it is, the less memory a runaway program can take. */
export const TIME_LIMIT_MS = 2_000;
/** For the type checker, which can be slow on a phone without any fault in the program. */
export const CHECK_LIMIT_MS = 10_000;
