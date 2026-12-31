/**
 * The three repairs of the guided tour, taken from the English
 * "TypeScript Error Detective" path (steps 1, 3 and 13) and completed so that
 * each program prints something.
 *
 * An answer is judged on what the compiler says, on what the program prints and
 * on the controls below. The text of the answer is never compared.
 */

export type ExerciseId = 'argument' | 'property' | 'partial';

/** A line added after the learner's code, which must compile or must not. */
export interface Control {
	id: string;
	code: string;
	expect: 'accepted' | 'refused';
}

export interface Exercise {
	id: ExerciseId;
	/** Broken program shown first. Code stays in English in both languages. */
	code: string;
	/** Outputs that prove the repair. */
	outputs: string[];
	controls: Control[];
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

export const EXERCISES: readonly Exercise[] = [
	{
		id: 'argument',
		code: argument,
		outputs: ['Welcome back, Alice!', 'Welcome back, 42!'],
		controls: [
			{ id: 'text', code: `formatWelcome('Zoe');`, expect: 'accepted' },
			{ id: 'number', code: `formatWelcome(42);`, expect: 'refused' }
		],
		solution: argument.replace('formatWelcome(user.id)', 'formatWelcome(user.name)')
	},
	{
		id: 'property',
		code: property,
		outputs: ['Alice, alice@example.com, 555-0100\nBob, bob@example.com, no phone'],
		controls: [
			{
				id: 'without',
				code: `const control: User = { name: 'Zoe', email: 'zoe@example.com' };`,
				expect: 'accepted'
			},
			{
				id: 'with',
				code: `const control: User = { name: 'Zoe', email: 'zoe@example.com', phone: '555-0101' };`,
				expect: 'accepted'
			},
			{
				id: 'wrong-type',
				code: `const control: User = { name: 'Zoe', email: 'zoe@example.com', phone: false };`,
				expect: 'refused'
			},
			{
				id: 'unknown-field',
				code: `const control: User = { name: 'Zoe', email: 'zoe@example.com', fone: '555-0101' };`,
				expect: 'refused'
			}
		],
		solution: property.replace('  email: string;\n', '  email: string;\n  phone?: string;\n')
	},
	{
		id: 'partial',
		code: partial,
		outputs: ['Alice, new@example.com'],
		controls: [
			{ id: 'other-field', code: `updateUser(alice, { name: 'Zoe' });`, expect: 'accepted' },
			{ id: 'wrong-type', code: `updateUser(alice, { email: false });`, expect: 'refused' }
		],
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
export const TIME_LIMIT_MS = 5_000;
