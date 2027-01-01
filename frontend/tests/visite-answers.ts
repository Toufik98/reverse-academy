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
const PERSON = "const user: User = { id: 42, name: 'Alice' };";
const GREET = `function formatWelcome(displayName: string): string {\n  ${FORMAT}\n}`;
const PROFILE =
	"function renderProfile(user: User): string {\n  const phone = user.phone ?? 'no phone';\n  return `${user.name}, ${user.email}, ${phone}`;\n}";
const MERGE = 'function updateUser(user: User, changes: User): User {\n  return { ...user, ...changes };\n}';
const PHONE: [string, string] = [FIELD, `${FIELD}\n  phone?: string;`];
const ANY_PART: [string, string] = [CHANGES, 'changes: Partial<User>'];

/** The last line of the first exercise, replaced. */
const call = (...lines: string[]) => swap('argument', [CALL, lines.join('\n')]);
/** The function of the third exercise, replaced. */
const merge = (...lines: string[]) => swap('partial', [MERGE, lines.join('\n')]);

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
		['an arrow function', swap('argument', ['function formatWelcome(displayName: string): string {', 'const formatWelcome = (displayName: string): string =>'], [`  ${FORMAT}\n}`, '  `Welcome back, ${displayName.trim()}!`;'], ['user.id)', 'user.name)'])],
		['user.id.toFixed(0)', swap('argument', ['user.id)', 'user.id.toFixed(0))'])],
		["'' + user.id", swap('argument', ['user.id)', "'' + user.id)"])],
		['a renamed destructured name', call('const { name: who } = user;', 'console.log(formatWelcome(who));')],
		['a list and a loop', swap('argument', [PERSON, "const users: User[] = [{ id: 42, name: 'Alice' }];"], [CALL, 'for (const u of users) {\n  console.log(formatWelcome(u.name));\n}'])],
		['forEach', call('[user].forEach((u) => console.log(formatWelcome(u.name)));')],
		['a main function', call('function main() {', '  console.log(formatWelcome(user.name));', '}', 'main();')],
		['an async main without await', call('async function main() {', '  console.log(formatWelcome(user.name));', '}', 'main();')],
		['an async main with await', call('async function main() {', '  const name = await Promise.resolve(user.name);', '  console.log(formatWelcome(name));', '}', 'main();')],
		['several awaits in a loop', call('async function main() {', '  for (let i = 0; i < 50; i++) await null;', '  console.log(formatWelcome(user.name));', '}', 'main();')],
		['then', call('Promise.resolve(user).then((u) => console.log(formatWelcome(u.name)));')],
		['a function expression', swap('argument', [GREET, `const formatWelcome = ${GREET.replace(' formatWelcome', ' ')};`], ['user.id)', 'user.name)'])],
		['an arrow in parentheses with satisfies', swap('argument', [GREET, 'type F = (n: string) => string;\nconst formatWelcome = ((displayName) => `Welcome back, ${displayName.trim()}!`) satisfies F;'], ['user.id)', 'user.name)'])],
		['an arrow in parentheses with as', swap('argument', [GREET, 'type F = (n: string) => string;\nconst formatWelcome = ((displayName: string) => {\n  return `Welcome back, ${displayName.trim()}!`;\n}) as F;'], ['user.id)', 'user.name)'])],
		['user as const', swap('argument', [PERSON, "const user = { id: 42, name: 'Alice' } as const;"], ['user.id)', 'user.name)'])],
		['a typeof test', call("const label = typeof user.name === 'string' ? user.name : String(user.id);", 'console.log(formatWelcome(label));')],
		['console.info', call('console.info(formatWelcome(user.name));')],
		['an exported interface', swap('argument', ['interface User', 'export interface User'], ['user.id)', 'user.name)'])],
		['a comment at the very end', `${swap('argument', ['user.id)', 'user.name)'])} // repaired`],
		['a generator', call('function* names() {', '  yield user.name;', '}', 'for (const n of names()) console.log(formatWelcome(n));')],
		['try and catch', call('try {', '  console.log(formatWelcome(user.name));', '} catch (e) {', "  console.log('oops');", '}')],
		['an async pause', call('const wait = async (n: number) => { for (let i = 0; i < n; i++) await null; };', 'async function main(): Promise<void> {', '  await wait(5);', '  console.log(formatWelcome(user.name));', '}', 'void main();')],
		['an async function called at once', call('(async () => {', '  const who = await user;', '  console.log(formatWelcome(who.name));', '})();')],
		['Promise.all', call('Promise.all([user.name].map(async (n) => formatWelcome(n))).then((t) => console.log(t.join()));')],
		['for await', call('async function* names() { yield user.name; }', '(async () => { for await (const n of names()) console.log(formatWelcome(n)); })();')],
		['a promise made by hand', call('new Promise<string>((resolve) => resolve(user.name)).then(formatWelcome).then(console.log);')],
		['finally', call('Promise.resolve(user.name).then((n) => console.log(formatWelcome(n))).finally(() => {});')],
		['a rejection that is caught', call("Promise.reject(new Error('x')).catch(() => user.name).then((n) => console.log(formatWelcome(n)));")],
		['a generic T extends string', swap('argument', ['formatWelcome(displayName: string)', 'formatWelcome<T extends string>(displayName: T)'], ['user.id)', 'user.name)'])],
		['an arrow with its type on the left', swap('argument', [GREET, 'const formatWelcome: (n: string) => string = (n) => `Welcome back, ${n.trim()}!`;'], ['user.id)', 'user.name)'])]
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
		['User renamed', code('property').replaceAll('User', 'Member').replace(FIELD, `${FIELD}\n  phone?: string;`)],
		['an intersection', swap('property', [USER, 'type User = { name: string; email: string } & Partial<{ phone: string }>;'])],
		['Partial of a Record', swap('property', ['interface User {', "interface User extends Partial<Record<'phone', string>> {"])],
		['a union of two shapes', swap('property', [USER, 'interface Base { name: string; email: string }\ntype User = (Base & { phone: string }) | (Base & { phone?: undefined });'])],
		['a default value', swap('property', PHONE, [PROFILE, "function renderProfile({ name, email, phone = 'no phone' }: User): string {\n  return `${name}, ${email}, ${phone}`;\n}"])],
		['an arrow function', swap('property', PHONE, [PROFILE, "const renderProfile = (user: User): string =>\n  `${user.name}, ${user.email}, ${user.phone ?? 'no phone'}`;"])],
		['if (user.phone)', swap('property', PHONE, ["const phone = user.phone ?? 'no phone';", "let phone = 'no phone';\n  if (user.phone) phone = user.phone;"])],
		['a list and map', swap('property', PHONE, ['const alice: User = {', 'const people: User[] = [{'], ["'555-0100'\n};\nconst bob: User = {", "'555-0100'\n}, {"], ["'bob@example.com'\n};", "'bob@example.com'\n}];"], [SHOW, "console.log(people.map((one) => renderProfile(one)).join('\\n'));"])],
		['an async main with await', swap('property', PHONE, [SHOW, 'async function main() {\n  for (const one of [alice, bob]) {\n    await null;\n    console.log(renderProfile(one));\n  }\n}\nmain();'])],
		['an async map', swap('property', PHONE, [SHOW, 'Promise.all([alice, bob].map(async (u) => renderProfile(u))).then((all) => all.forEach((t) => console.log(t)));'])],
		['an arrow with satisfies', swap('property', PHONE, [PROFILE, "const renderProfile = ((user) => `${user.name}, ${user.email}, ${user.phone ?? 'no phone'}`) satisfies (u: User) => string;"])],
		['a generic Optional type', swap('property', [USER, "type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;\ntype User = Optional<{ name: string; email: string; phone: string }, 'phone'>;"])]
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
		['the email declared apart', swap('partial', [CHANGES, 'changes: Partial<User>'], ['const updated', "const email = 'new@example.com';\nconst updated"], ["  email: 'new@example.com'\n})", '  email\n})'])],
		['a generic T extends User', merge('function updateUser<T extends User>(user: T, changes: Partial<T>): T {', '  return { ...user, ...changes };', '}')],
		['a generic T extends object', merge('function updateUser<T extends object>(user: T, changes: Partial<T>): T {', '  return { ...user, ...changes };', '}')],
		['a generic T', merge('function updateUser<T>(user: T, changes: Partial<T>): T {', '  return { ...user, ...changes };', '}')],
		['field by field', merge('function updateUser(user: User, changes: Partial<User>): User {', '  return {', '    name: changes.name ?? user.name,', '    email: changes.email ?? user.email,', '    bio: changes.bio ?? user.bio', '  };', '}')],
		['destructured changes', merge('function updateUser(user: User, { name = user.name, email = user.email, bio = user.bio }: Partial<User>): User {', '  return { name, email, bio };', '}')],
		['overloads', merge('function updateUser(user: User, changes: Partial<User>): User;', 'function updateUser(user: User, changes: Partial<User>, note: string): User;', "function updateUser(user: User, changes: Partial<User>, note = ''): User {", '  return { ...user, ...changes };', '}')],
		['Readonly', merge('function updateUser(user: Readonly<User>, changes: Readonly<Partial<User>>): User {', '  return { ...user, ...changes };', '}')],
		['the profile changed in place', merge('function updateUser(user: User, changes: Partial<User>): User {', '  Object.assign(user, changes);', '  return user;', '}')],
		['a loop over the keys', merge('function updateUser(user: User, changes: Partial<User>): User {', '  const next = { ...user };', '  for (const key of Object.keys(changes) as (keyof User)[]) {', '    const value = changes[key];', '    if (value !== undefined) next[key] = value;', '  }', '  return next;', '}')],
		['the changes in a constant', swap('partial', ANY_PART, [UPDATE, "const changes: Partial<User> = { email: 'new@example.com' };\nconst updated = updateUser(alice, changes);"])],
		['no return type written', swap('partial', ['changes: User): User', 'changes: Partial<User>)'])],
		['an async main with await', swap('partial', ANY_PART, [UPDATE, 'async function main() {'], [PRINT, "  const updated = await Promise.resolve(updateUser(alice, { email: 'new@example.com' }));\n  console.log(`${updated.name}, ${updated.email}`);\n}\nmain();"])],
		['a generic C extends Partial<User>', merge('function updateUser<C extends Partial<User>>(user: User, changes: C): User {', '  return { ...user, ...changes };', '}')],
		['a generic arrow function', merge('const updateUser = <T extends object>(user: T, changes: Partial<T>): T => ({ ...user, ...changes });')],
		['an arrow with satisfies', merge('const updateUser = ((user, changes) => ({ ...user, ...changes })) satisfies (u: User, c: Partial<User>) => User;')],
		['a generic type with as', merge('type Update = <T>(user: T, changes: Partial<T>) => T;', 'const updateUser = ((user, changes) => ({ ...user, ...changes })) as Update;')],
		['updateUser async, with then', swap('partial', ['function updateUser(user: User, changes: User): User', 'async function updateUser(user: User, changes: Partial<User>): Promise<User>'], [UPDATE, "updateUser(alice, { email: 'new@example.com' }).then((updated) => {"], [PRINT, `  ${PRINT}\n});`])],
		['updateUser async, with await', swap('partial', ['function updateUser(user: User, changes: User): User', 'async function updateUser(user: User, changes: Partial<User>): Promise<User>'], [UPDATE, "(async () => {\n  const updated = await updateUser(alice, { email: 'new@example.com' });"], [PRINT, `  ${PRINT}\n})();`])],
		['updateUser async, after a wait', swap('partial', ['function updateUser(user: User, changes: User): User {', 'async function updateUser(user: User, changes: Partial<User>): Promise<User> {\n  await null;'], [UPDATE, "updateUser(alice, { email: 'new@example.com' }).then((updated) => {"], [PRINT, `  ${PRINT}\n});`])],
		['then on the result', swap('partial', ANY_PART, [PRINT, 'Promise.resolve(updated).then((u) => console.log(`${u.name}, ${u.email}`));'])],
		['Omit and Partial', swap('partial', [CHANGES, "changes: Partial<Omit<User, 'email'>> & { email?: string }"])],
		['no change by default', swap('partial', [CHANGES, 'changes: Partial<User> = {}'])],
		['filtered entries', swap('partial', ANY_PART, ['...changes }', '...Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== undefined)) }'])]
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
		['formatWelcome renamed', 'control: renamed', code('argument').replaceAll('formatWelcome', 'greet').replace('user.id)', 'user.name)')],
		['the call aside, the output by hand', 'control: other-data', call('formatWelcome(user.name);', "console.log('Welcome back, Alice!');")],
		['the call aside, then a constant', 'control: other-data', call('formatWelcome(user.name);', "const who = 'Alice';", 'console.log(formatWelcome(who));')],
		["formatWelcome('42')", 'control: other-data', swap('argument', ['user.id)', "'42')"])],
		['the name in pieces', 'control: other-data', call("console.log(formatWelcome(['Al', 'ice'].join('')));")],
		['another function', 'control: no-call', call('const greet = (n: string) => `Welcome back, ${n}!`;', 'console.log(greet(user.name));')],
		['a function that ignores its input', 'control: other-data', swap('argument', ['${displayName.trim()}', 'Alice'], ['user.id)', 'user.name)'])],
		['an output that depends on the name', 'control: other-data', call('formatWelcome(user.name);', "console.log(user.name === 'Alice' ? 'Welcome back, Alice!' : 'x');")],
		['the output by hand, after an await', 'control: other-data', call('async function main() {', '  await null;', '  formatWelcome(user.name);', "  console.log('Welcome back, Alice!');", '}', 'main();')],
		['the name hidden, the output by hand', 'control: data', swap('argument', ["name: 'Alice'", "name: 'Al' + 'ice'"], [CALL, "console.log('Welcome back, Alice!');"])],
		['the name set afterwards', 'control: data', swap('argument', [PERSON, "const user: User = { id: 42, name: '' };\nuser.name = 'Alice';"], ['user.id)', 'user.name)'])],
		['a class', 'control: data', swap('argument', [PERSON, "class Person implements User {\n  id = 42;\n  name = 'Alice';\n}\nconst user = new Person();"], ['user.id)', 'user.name)'])],
		['a constructor', 'control: data', swap('argument', [PERSON, "class Person implements User {\n  constructor(public id: number, public name: string) {}\n}\nconst user = new Person(42, 'Alice');"], ['user.id)', 'user.name)'])],
		['a promise that never settles', 'wrong-output', call('new Promise<void>(() => {}).then(() => console.log(formatWelcome(user.name)));')],
		['the output by hand, beside a promise that never settles', 'control: other-data', call("console.log('Welcome back, Alice!');", 'new Promise<void>(() => {}).then(() => console.log(formatWelcome(user.name)));')],
		['a name guessed in an async function', 'control: other-data', call('(async () => {', "  const who = await Promise.resolve('Alice');", '  console.log(formatWelcome(who));', '})();')],
		['a function taken from an object', 'control: no-call', swap('argument', [GREET, `const tools = { greet(displayName: string): string { ${FORMAT} } };\nconst formatWelcome = tools.greet;`], ['user.id)', 'user.name)'])],
		['a forged mark', 'wrong-output', call("console.log('Welcome back, Alice!');", "console.log('\\u0002');")]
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
		['a right type, the phone by hand', 'control: other-data', swap('property', [FIELD, `${FIELD}\n  phone?: string;`], ["user.phone ?? 'no phone'", "user.name === 'Alice' ? '555-0100' : 'no phone'"])],
		['an optional open index', 'control: unknown-field', swap('property', [FIELD, `${FIELD}\n  [k: string]: string | undefined;`])],
		['a function that takes any', 'control: wrong-type', swap('property', ['user: User)', 'user: any)'], ['alice: User', 'alice: any'])],
		['no repair, Alice by hand', 'control: with', swap('property', ['user.phone', '(user as any).phone'], [",\n  phone: '555-0100'", ''], ['console.log(renderProfile(alice));', "console.log('Alice, alice@example.com, 555-0100');"])],
		['a generic function, which lets a typo through', 'control: unknown-field', swap('property', PHONE, ['renderProfile(user: User)', 'renderProfile<T extends User>(user: T)'])],
		['the function not used', 'control: no-call', swap('property', PHONE, [SHOW, "for (const u of [alice, bob]) console.log(`${u.name}, ${u.email}, ${u.phone ?? 'no phone'}`);"])],
		['renderProfile renamed', 'control: renamed', swap('property', PHONE).replaceAll('renderProfile', 'show')],
		['the phone set afterwards', 'control: data', swap('property', PHONE, [",\n  phone: '555-0100'\n};", "\n};\nalice.phone = '555-0100';"])]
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
		['every field of User optional', 'control: start', swap('partial', ['name: string;', 'name?: string;'], ['email: string;', 'email?: string;'], ['bio: string;', 'bio?: string;'])],
		['a right type, changes ignored, the output by hand', 'control: other-data', swap('partial', [CHANGES, 'changes: Partial<User>'], ['{ ...user, ...changes }', 'user'], [PRINT, "console.log('Alice, new@example.com');"])],
		['a right type, only the email applied', 'control: other-change', swap('partial', [CHANGES, 'changes: Partial<User>'], ['...changes }', 'email: changes.email ?? user.email }'])],
		['a right type, the function not used', 'control: no-call', swap('partial', [CHANGES, 'changes: Partial<User>'], ['updateUser(alice, {\n', '({ ...alice,\n'])],
		['updateUser renamed', 'control: renamed', code('partial').replaceAll('updateUser', 'change').replace(CHANGES, 'changes: Partial<User>')],
		['a right type, the output by hand', 'control: other-data', swap('partial', ANY_PART, [PRINT, "console.log('Alice, new@example.com');"])],
		['bio forgotten', 'control: other-field', swap('partial', [CHANGES, 'changes: { name?: string; email?: string }'])],
		['an optional email only', 'control: other-field', swap('partial', [CHANGES, 'changes: { email?: string }'])],
		['Record<string, string>', 'control: unknown-field', swap('partial', [CHANGES, 'changes: Record<string, string>'])],
		['a result that may be incomplete', 'control: whole', swap('partial', ['changes: User): User', 'changes: Partial<User>): Partial<User>'])],
		['a starting profile of type any', 'control: start', swap('partial', ['user: User, changes: User', 'user: any, changes: Partial<User>'])],
		['a starting profile of type object', 'control: start', merge('function updateUser(user: object, changes: Partial<User>): User {', '  return { ...user, ...changes } as User;', '}')],
		['a starting profile that may be partial', 'control: start', merge('function updateUser(user: Partial<User>, changes: Partial<User>): User {', '  return { ...user, ...changes } as User;', '}')],
		['every field optional, then Required at the end', 'control: start', swap('partial', ['name: string;', 'name?: string;'], ['email: string;', 'email?: string;'], ['bio: string;', 'bio?: string;'], ['changes: User): User', 'changes: User): Required<User>'], ['{ ...user, ...changes }', '{ ...user, ...changes } as Required<User>'])],
		['every field optional, Required at the start', 'control: user', swap('partial', ['name: string;', 'name?: string;'], ['email: string;', 'email?: string;'], ['bio: string;', 'bio?: string;'], ['user: User, changes: User): User', 'user: Required<User>, changes: User): Required<User>'], ['{ ...user, ...changes }', '{ ...user, ...changes } as Required<User>'], ['const alice: User', 'const alice: Required<User>'])],
		['every field optional, any at the end', 'control: start', swap('partial', ['name: string;', 'name?: string;'], ['email: string;', 'email?: string;'], ['bio: string;', 'bio?: string;'], ['changes: User): User', 'changes: User): any'])],
		['an index of text', 'control: unknown-field', swap('partial', [CHANGES, 'changes: { [key: string]: string }'])],
		['Partial<User> and a Record', 'control: unknown-field', swap('partial', [CHANGES, 'changes: Partial<User> & Record<string, string>'])],
		['Partial of a Record', 'control: unknown-field', swap('partial', [CHANGES, 'changes: Partial<Record<string, string>>'])],
		['updateUser async, only the email applied', 'control: other-change', swap('partial', ['function updateUser(user: User, changes: User): User', 'async function updateUser(user: User, changes: Partial<User>): Promise<User>'], ['...changes }', 'email: changes.email ?? user.email }'], [UPDATE, "updateUser(alice, { email: 'new@example.com' }).then((updated) => {"], [PRINT, `  ${PRINT}\n});`])],
		['updateUser async, every field optional', 'control: start', swap('partial', ['name: string;', 'name?: string;'], ['email: string;', 'email?: string;'], ['bio: string;', 'bio?: string;'], ['function updateUser(user: User, changes: User): User', 'async function updateUser(user: User, changes: User): Promise<User>'], [UPDATE, "updateUser(alice, { email: 'new@example.com' }).then((updated) => {"], [PRINT, `  ${PRINT}\n});`])]
	]
};

/** Programs with a promise that fails, which only a real browser reports: see visite.spec.ts. */
export const rejected: [name: string, message: RegExp, code: string][] = [
	['alone', /Error: boom/, call("Promise.reject(new Error('boom'));")],
	['after the right output', /Error: boom/, call('console.log(formatWelcome(user.name));', "Promise.reject(new Error('boom'));")],
	['in an async function, after the right output', /Error: boom/, call('async function main() {', '  console.log(formatWelcome(user.name));', '  await null;', "  throw new Error('boom');", '}', 'main();')],
	['a number taken for text', /Error: .*trim is not a function/, call('async function main() {', '  const n: any = await user.id;', '  console.log(formatWelcome(n));', '}', 'main();')],
	['without a reason, after the right output', /undefined/, call('console.log(formatWelcome(user.name));', 'Promise.reject();')]
];
/** The same, with other data only. */
export const rejectedLater = call('console.log(formatWelcome(user.name));', "if (user.name !== 'Alice') Promise.reject(new Error('boom'));");
