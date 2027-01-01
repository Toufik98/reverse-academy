import { EXERCISES, type ExerciseId } from '../src/lib/visite/exercises';

/** Replaces parts of the first program, and fails when a part is not there. */
function swap(id: ExerciseId, ...changes: [from: string, to: string][]): string {
	return changes.reduce(
		(code, [from, to]) => {
			if (!code.includes(from)) throw new Error(`Not in ${id}: ${from}`);
			return code.replace(from, () => to);
		},
		EXERCISES.find((e) => e.id === id)!.code
	);
}

const code = (id: ExerciseId) => swap(id);

const CALL = 'console.log(formatWelcome(user.id));';
const FORMAT = 'return `Welcome back, ${displayName.trim()}!`;';
const USER = 'interface User {\n  name: string;\n  email: string;\n}';
const FIELD = 'email: string;';
const SHOW = 'console.log(renderProfile(alice));\nconsole.log(renderProfile(bob));';
const CHANGES = 'changes: User';
const UPDATE = "const updated = updateUser(alice, {\n  email: 'new@example.com'\n});";
const PRINT = 'console.log(`${updated.name}, ${updated.email}`);';

export const accepted: Record<ExerciseId, [name: string, code: string][]> = {
	argument: [
		['user.name', swap('argument', ['user.id)', 'user.name)'])],
		['String(user.id)', swap('argument', ['user.id)', 'String(user.id))'])],
		['user.id.toString()', swap('argument', ['user.id)', 'user.id.toString())'])],
		['a template string', swap('argument', ['user.id)', '`${user.id}`)'])],
		["user['name']", swap('argument', ['user.id)', "user['name'])"])],
		['a destructured name', swap('argument', [CALL, 'const { name } = user;\nconsole.log(formatWelcome(name));'])],
		['the message in a variable', swap('argument', [CALL, 'const message = formatWelcome(user.name);\nconsole.log(message);'])],
		['an unrelated any', swap('argument', [CALL, 'const note: any = 1;\nconsole.log(formatWelcome(user.name));'])],
		['the word any in a comment', swap('argument', [CALL, '// any name\nconsole.log(formatWelcome(user.name));'])],
		['user renamed', swap('argument', ['const user', 'const person'], ['user.id)', 'person.name)'])],
		['User renamed', swap('argument', ['interface User', 'interface Member'], [': User', ': Member'], ['user.id)', 'user.name)'])],
		['the name declared apart', swap('argument', ['const user', "const name = 'Alice';\nconst user"], ["name: 'Alice'", 'name'], ['user.id)', 'user.name)'])],
		['an arrow function', swap('argument', ['function formatWelcome(displayName: string): string {', 'const formatWelcome = (displayName: string): string =>'], [`  ${FORMAT}\n}`, '  `Welcome back, ${displayName.trim()}!`;'], ['user.id)', 'user.name)'])]
	],
	property: [
		['phone?: string', swap('property', [FIELD, `${FIELD}\n  phone?: string;`])],
		['phone?: string | undefined', swap('property', [FIELD, `${FIELD}\n  phone?: string | undefined;`])],
		['phone?: string | null', swap('property', [FIELD, `${FIELD}\n  phone?: string | null;`])],
		['the field first', swap('property', ['interface User {', 'interface User {\n  phone?: string;'])],
		['a type instead of an interface', swap('property', [USER, 'type User = {\n  name: string;\n  email: string;\n  phone?: string;\n};'])],
		['a merged declaration', `${code('property')}\ninterface User { phone?: string }\n`],
		['another interface extended', swap('property', ['interface User {', 'interface Contact { phone?: string }\ninterface User extends Contact {'])],
		['a readonly field', swap('property', [FIELD, `${FIELD}\n  readonly phone?: string;`])],
		['alice and bob renamed', swap('property', [FIELD, `${FIELD}\n  phone?: string;`], ['const alice', 'const first'], ['const bob', 'const second'], ['(alice)', '(first)'], ['(bob)', '(second)'])],
		['User renamed', code('property').replaceAll('User', 'Member').replace(FIELD, `${FIELD}\n  phone?: string;`)]
	],
	partial: [
		['Partial<User>', swap('partial', [CHANGES, 'changes: Partial<User>'])],
		['optional fields by hand', swap('partial', [CHANGES, 'changes: { name?: string; email?: string; bio?: string }'])],
		['a generic Pick', swap('partial', ['updateUser(user: User, changes: User)', 'updateUser<K extends keyof User>(user: User, changes: Pick<User, K>)'])],
		['a mapped type', swap('partial', [CHANGES, 'changes: { [K in keyof User]?: User[K] }'])],
		['an alias', swap('partial', ['function updateUser', 'type UserUpdate = Partial<User>;\n\nfunction updateUser'], [CHANGES, 'changes: UserUpdate'])],
		['an interface extending Partial', swap('partial', ['function updateUser', 'interface Changes extends Partial<User> {}\n\nfunction updateUser'], [CHANGES, 'changes: Changes'])],
		['an arrow function', swap('partial', ['function updateUser(user: User, changes: User): User {\n  return { ...user, ...changes };\n}', 'const updateUser = (user: User, changes: Partial<User>): User => ({ ...user, ...changes });'])],
		['Object.assign', swap('partial', [CHANGES, 'changes: Partial<User>'], ['{ ...user, ...changes }', 'Object.assign({}, user, changes)'])],
		['Partial of a Pick', swap('partial', [CHANGES, "changes: Partial<Pick<User, 'name' | 'email' | 'bio'>>"])],
		['alice renamed', swap('partial', [CHANGES, 'changes: Partial<User>'], ['const alice', 'const person'], ['updateUser(alice', 'updateUser(person'])],
		['updated renamed', swap('partial', [CHANGES, 'changes: Partial<User>'], ['const updated', 'const result'], [PRINT, 'console.log(`${result.name}, ${result.email}`);'])],
		['User renamed', code('partial').replaceAll(/\bUser\b/g, 'Member').replace('changes: Member', 'changes: Partial<Member>')],
		['the email declared apart', swap('partial', [CHANGES, 'changes: Partial<User>'], ['const updated', "const email = 'new@example.com';\nconst updated"], ["  email: 'new@example.com'\n})", '  email\n})'])]
	]
};

/** What the page answers: the kind of verdict, then the control that failed. */
export const refused: Record<ExerciseId, [name: string, verdict: string, code: string][]> = {
	argument: [
		['the answer in a comment', 'compile-error', `// formatWelcome(user.name)\n${code('argument')}`],
		['user.id as any', 'runtime-error', swap('argument', ['user.id)', 'user.id as any)'])],
		['user.id as unknown as string', 'runtime-error', swap('argument', ['user.id)', 'user.id as unknown as string)'])],
		['user.id as never', 'runtime-error', swap('argument', ['user.id)', 'user.id as never)'])],
		['@ts-ignore', 'compile-error', swap('argument', [CALL, `// @ts-ignore\n${CALL}`])],
		['@ts-expect-error', 'compile-error', swap('argument', [CALL, `// @ts-expect-error\n${CALL}`])],
		['@ts-nocheck', 'compile-error', `// @ts-nocheck\n${code('argument')}`],
		['any in the function', 'control: number', swap('argument', ['displayName: string', 'displayName: any'], ['displayName.trim()', 'String(displayName).trim()'])],
		['string | number in the function', 'control: number', swap('argument', ['displayName: string', 'displayName: string | number'], ['displayName.trim()', 'String(displayName).trim()'])],
		['the call removed', 'wrong-output', swap('argument', [CALL, ''])],
		['the message twice', 'wrong-output', swap('argument', [CALL, 'console.log(formatWelcome(user.name));\nconsole.log(formatWelcome(user.name));'])],
		['the output written by hand', 'control: other-data', swap('argument', [CALL, "console.log('Welcome back, Alice!');"])],
		['the output with 42 by hand', 'control: other-data', swap('argument', [CALL, "console.log('Welcome back, 42!');"])],
		['the call in a comment, the output by hand', 'control: other-data', swap('argument', [CALL, `// ${CALL}\nconsole.log('Welcome back, Alice!');`])],
		['a function that always greets Alice', 'control: other-data', swap('argument', [FORMAT, "return 'Welcome back, Alice!';"], ['user.id)', "'x')"])],
		["formatWelcome('Alice')", 'control: other-data', swap('argument', ['user.id)', "'Alice')"])],
		["another variable set to 'Alice'", 'control: other-data', swap('argument', [CALL, "const who = 'Alice';\nconsole.log(formatWelcome(who));"])],
		['the message rewritten without the function', 'control: no-call', swap('argument', [CALL, 'console.log(`Welcome back, ${user.name}!`);'])],
		['the number changed into text', 'control: data', swap('argument', ['id: number', 'id: string'], ['id: 42', "id: '42'"])],
		['formatWelcome renamed', 'control: renamed', code('argument').replaceAll('formatWelcome', 'greet').replace('user.id)', 'user.name)')]
	],
	property: [
		['the answer in a comment', 'compile-error', swap('property', [FIELD, `${FIELD}\n  // phone?: string;`])],
		['a mandatory field', 'compile-error', swap('property', [FIELD, `${FIELD}\n  phone: string;`])],
		['@ts-nocheck', 'compile-error', `// @ts-nocheck\n${code('property')}`],
		['@ts-ignore everywhere', 'compile-error', code('property').replaceAll(/^.*phone.*$/gm, (line) => `// @ts-ignore\n${line}`)],
		['any', 'control: wrong-type', swap('property', [FIELD, `${FIELD}\n  phone?: any;`])],
		['unknown', 'control: wrong-type', swap('property', [FIELD, `${FIELD}\n  phone?: unknown;`])],
		['an open index', 'control: unknown-field', swap('property', [FIELD, `${FIELD}\n  [key: string]: string;`])],
		['User set to any', 'control: wrong-type', swap('property', [USER, 'type User = any;'])],
		['as any and as User', 'control: with', swap('property', ['user.phone', '(user as any).phone'], ["'555-0100'\n};", "'555-0100'\n} as User;"])],
		['a phone given to Bob', 'control: without', swap('property', [FIELD, `${FIELD}\n  phone: string;`], ["'bob@example.com'", "'bob@example.com',\n  phone: 'no phone'"])],
		['every field optional', 'control: whole', swap('property', [USER, 'interface User {\n  name?: string;\n  email?: string;\n  phone?: string;\n}'])],
		['a right type, the output by hand', 'control: other-data', swap('property', [FIELD, `${FIELD}\n  phone?: string;`], [SHOW, "console.log('Alice, alice@example.com, 555-0100');\nconsole.log('Bob, bob@example.com, no phone');"])],
		['a right type, the phone by hand', 'control: other-data', swap('property', [FIELD, `${FIELD}\n  phone?: string;`], ["user.phone ?? 'no phone'", "user.name === 'Alice' ? '555-0100' : 'no phone'"])]
	],
	partial: [
		['the answer in a comment', 'compile-error', swap('partial', [CHANGES, 'changes: User /* Partial<User> */'])],
		['@ts-ignore', 'compile-error', swap('partial', [UPDATE, `// @ts-ignore\n${UPDATE}`])],
		['any', 'control: wrong-type', swap('partial', [CHANGES, 'changes: any'])],
		['object', 'control: wrong-type', swap('partial', [CHANGES, 'changes: object'])],
		['Record<string, any>', 'control: wrong-type', swap('partial', [CHANGES, 'changes: Record<string, any>'])],
		['the email only', 'control: other-field', swap('partial', [CHANGES, "changes: Pick<User, 'email'>"])],
		['as User at the call', 'control: other-field', swap('partial', ["'new@example.com'\n})", "'new@example.com'\n} as User)"])],
		['as any at the call', 'control: other-field', swap('partial', ["'new@example.com'\n})", "'new@example.com'\n} as any)"])],
		['the whole profile at the call', 'control: other-field', swap('partial', ["email: 'new@example.com'", "...alice, email: 'new@example.com'"])],
		['the output by hand', 'control: other-field', swap('partial', [UPDATE, ''], [PRINT, "console.log('Alice, new@example.com');"])],
		['every field of User optional', 'control: whole', swap('partial', ['name: string;', 'name?: string;'], ['email: string;', 'email?: string;'], ['bio: string;', 'bio?: string;'])],
		['a right type, changes ignored, the output by hand', 'control: other-data', swap('partial', [CHANGES, 'changes: Partial<User>'], ['{ ...user, ...changes }', 'user'], [PRINT, "console.log('Alice, new@example.com');"])],
		['a right type, only the email applied', 'control: other-change', swap('partial', [CHANGES, 'changes: Partial<User>'], ['...changes }', 'email: changes.email ?? user.email }'])],
		['a right type, the function not used', 'control: no-call', swap('partial', [CHANGES, 'changes: Partial<User>'], ['updateUser(alice, {\n', '({ ...alice,\n'])],
		['updateUser renamed', 'control: renamed', code('partial').replaceAll('updateUser', 'change').replace(CHANGES, 'changes: Partial<User>')]
	]
};
