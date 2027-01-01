import type { SupportedLocale } from '$types/i18n';
import type { CodeError } from './checker';
import { EXERCISES, type ExerciseId } from './exercises';
import { explainWith, type Explanations } from './explain';
import { frenchSpaces } from './french-spaces';

/** Text between backticks is shown as code. */
export interface ExerciseCopy {
	short: string;
	title: string;
	scenario: string;
	task: string;
	hint: string;
	/** One text per accepted output, in the same order. */
	lessons: string[];
	/** Shown when the matching control does not behave as it should. */
	controls: Record<string, string>;
}

export interface TourCopy {
	title: string;
	intro: string;
	privacy: string;
	steps: string;
	step: (n: number, total: number) => string;
	repaired: string;
	editor: string;
	run: string;
	shortcut: string;
	loading: string;
	slow: string;
	running: string;
	loadFailed: string;
	noScript: string;
	result: string;
	empty: string;
	refused: (count: number) => string;
	line: (n: number) => string;
	meaning: string;
	otherErrors: string;
	stopped: string;
	stoppedText: string;
	anyNote: string;
	timeout: string;
	timeoutText: string;
	compilerFailure: string;
	compilerFailureText: string;
	outputLimit: string;
	outputLimitText: string;
	wrongOutput: string;
	notYet: string;
	/** Controls shared by the three exercises. `{name}` is the function of the exercise. */
	checks: Record<string, string>;
	/** Above what the program prints when it runs again with other data. */
	again: string;
	changed: string;
	/** On arrival, after a run that the page did not survive. */
	crashed: string;
	crashedText: string;
	printed: string;
	nothing: string;
	wanted: string;
	why: string;
	hint: string;
	solution: string;
	tooLong: string;
	reset: string;
	undoReset: string;
	previous: string;
	next: string;
	finished: string;
	finishedText: string;
	source: string;
	restart: string;
	restartQuestion: string;
	restartYes: string;
	restartNo: string;
	restarted: string;
	resumed: string;
	storageBlocked: string;
	explain: (error: CodeError) => string;
	explainOther: string;
	exercises: Record<ExerciseId, ExerciseCopy>;
}

const enErrors: Explanations = {
	missing: (type, fields) => `To be a \`${type}\`, this value still lacks: ${fields}.`,
	argument: (expected, received) =>
		`This function expects \`${expected}\`. It is given \`${received}\`. The program has not run: the problem was found before.`,
	assign: (expected, received) =>
		`This place is meant for \`${expected}\`. The value is \`${received}\`.`,
	noProperty: (name, type) =>
		`The type \`${type}\` does not declare \`${name}\`. For the compiler, that field does not exist.`,
	extraProperty: (name, type) =>
		`This object contains \`${name}\`, which \`${type}\` does not declare.`,
	didYouMean: (name, suggestion) =>
		`\`${name}\` does not exist here. The compiler suggests \`${suggestion}\`.`,
	noName: (name) => `Nothing is called \`${name}\` in this program. Check the spelling.`,
	argumentCount: (expected, received) =>
		`This function takes ${expected} value(s). The call gives ${received}.`,
	maybeMissing: () => 'This value may be missing. Handle that case before using it.',
	implicitAny: (name) => `The compiler cannot guess the type of \`${name}\`. Write it down.`,
	typeArgument: (type) =>
		`\`${type}\` works on another type. Name it between angle brackets, as in \`${type}<User>\`.`,
	awaitOutside: () =>
		'`await` only works inside an `async` function here. Put this line in one, or use `.then`.',
	syntax: () =>
		'The compiler cannot read this line to the end. A bracket, a quote or a comma is often missing just before it.',
	other: 'Look at the underlined code and at the words between quotes: they name what the compiler cannot accept.'
};

const frErrors: Explanations = {
	missing: (type, fields) => `Pour former un \`${type}\`, il manque ici : ${fields}.`,
	argument: (expected, received) =>
		`Cette fonction attend \`${expected}\`. On lui donne \`${received}\`. Le programme n'a pas tourné : le problème a été trouvé avant.`,
	assign: (expected, received) =>
		`Cette place est prévue pour \`${expected}\`. La valeur est de type \`${received}\`.`,
	noProperty: (name, type) =>
		`Le type \`${type}\` ne déclare pas \`${name}\`. Pour le compilateur, ce champ n'existe pas.`,
	extraProperty: (name, type) => `Cet objet contient \`${name}\`, que \`${type}\` ne déclare pas.`,
	didYouMean: (name, suggestion) =>
		`\`${name}\` n'existe pas ici. Le compilateur propose \`${suggestion}\`.`,
	noName: (name) => `Rien ne s'appelle \`${name}\` dans ce programme. Vérifiez l'orthographe.`,
	argumentCount: (expected, received) =>
		`Nombre de valeurs attendues par la fonction : ${expected}. Nombre de valeurs données : ${received}.`,
	maybeMissing: () => "Cette valeur peut être absente. Prévoyez ce cas avant de l'utiliser.",
	implicitAny: (name) => `Le compilateur ne peut pas deviner le type de \`${name}\`. Écrivez-le.`,
	typeArgument: (type) =>
		`\`${type}\` s'applique à un autre type. Nommez-le entre chevrons, comme dans \`${type}<User>\`.`,
	awaitOutside: () =>
		"Ici, `await` ne marche que dans une fonction `async`. Placez cette ligne dans une fonction de ce type, ou utilisez `.then`.",
	syntax: () =>
		"Le compilateur ne peut pas lire cette ligne jusqu'au bout. Il manque souvent une parenthèse, un guillemet ou une virgule juste avant.",
	other:
		"Regardez le code souligné et les mots entre guillemets : ils nomment ce que le compilateur refuse."
};

const en: TourCopy = {
	title: 'Three TypeScript repairs',
	intro: 'Three broken programs. Run them, read the error, repair them. Nothing to install, no account.',
	privacy: 'Your code runs in this browser and is saved only here. It is not sent anywhere.',
	steps: 'Repairs',
	step: (n, total) => `Repair ${n} of ${total}`,
	repaired: 'repaired',
	editor: 'Code to repair',
	run: 'Run',
	shortcut: 'Ctrl or Cmd + Enter',
	loading: 'Loading the TypeScript compiler: about 1 MB, only once.',
	slow: 'The connection is slow, loading goes on. You can already edit the code.',
	running: 'Checking and running…',
	loadFailed:
		'The compiler could not be loaded. Your code is still here. Check the connection, then run again.',
	noScript:
		'Running the code needs JavaScript, which is off in this browser. You can still read the three programs.',
	result: 'Result',
	empty: 'Nothing has run yet. This program is broken on purpose: run it to see the error.',
	refused: (count) =>
		count === 1 ? 'The compiler refuses this program' : `The compiler refuses this program, ${count} errors`,
	line: (n) => `Line ${n}`,
	meaning: 'In plain words',
	otherErrors: 'Also reported',
	stopped: 'The program stopped halfway',
	stoppedText: 'The compiler let it through, but it failed while running.',
	anyNote: '`any` silences the compiler. It does not repair the value.',
	timeout: 'Stopped after 2 seconds',
	timeoutText: 'The program had not finished. Look for a loop without an exit.',
	compilerFailure: 'The compiler gave up',
	compilerFailureText: 'It could not process this program. Undo your last change, then run again.',
	outputLimit: 'Stopped: too much text',
	outputLimitText: 'The program printed more than 10,000 characters.',
	wrongOutput: 'It runs, but does not print what is expected',
	notYet: 'It runs, but the repair is incomplete',
	checks: {
		'other-data': 'The program works for Alice, not for someone else. Its output must come from the data, not be written by hand.',
		'no-call': 'The output is right, but the page does not see it go through `{name}`. Write `{name}` directly as a function, and keep the call to it.',
		data: 'To check a repair, the page runs the program again with another person. It no longer finds the original data. Put it back and repair the rest.',
		renamed: 'The page checks the function `{name}` and no longer finds it. Give it back its name.'
	},
	again: 'Printed with other data',
	changed: 'You repaired this program, then changed it. Run it again to check it.',
	crashed: 'The last program brought the page down',
	crashedText:
		'It probably filled the memory. Your code is still here, and nothing has been run again. Look for a list or an array that keeps growing.',
	printed: 'Printed',
	nothing: 'nothing',
	wanted: 'Expected',
	why: 'Why it works',
	hint: 'Hint',
	solution: 'Show one repair',
	tooLong: 'This editor stops at 5,000 characters.',
	reset: 'Restore the broken program',
	undoReset: 'Bring my code back',
	previous: 'Previous repair',
	next: 'Next repair',
	finished: 'All three programs work',
	finishedText:
		'You read three real compiler errors and removed their cause. The five full paths of the project are written but not open yet.',
	source: 'Read the source code on GitHub',
	restart: 'Start the tour again',
	restartQuestion: 'Erase your code and your repairs from this browser?',
	restartYes: 'Erase and start again',
	restartNo: 'Keep them',
	restarted: 'The tour starts from the beginning.',
	resumed: 'Welcome back. Your code and your repairs are still here.',
	storageBlocked:
		'This browser blocks saving. The tour works, but your code will be lost when you leave the page.',
	explain: (error) => explainWith(enErrors, error),
	explainOther: enErrors.other,
	exercises: {
		argument: {
			short: 'The call',
			title: 'The welcome message',
			scenario: 'This program welcomes Alice back. It does not compile.',
			task: 'Run it and read the error. Then repair the call on the last line, without changing the function.',
			hint: 'Look at the `user` object. Which of its fields is text?',
			lessons: [
				'`displayName: string` is a contract: the function takes text only. The compiler checks every call before the program starts. In plain JavaScript, the failure would have come later, while running.',
				'The contract holds: you do give text. But the message greets “42”. The compiler checks types, not what you meant. With `user.name`, it would greet Alice.'
			],
			controls: {
				text: 'The function no longer takes plain text such as `\'Zoe\'`. Restore `displayName: string` and repair the call.',
				number:
					'The message appears, but `formatWelcome(42)` now passes too: the function checks nothing. Keep `displayName: string` and repair the call.'
			}
		},
		property: {
			short: 'The field',
			title: 'A field the type does not know',
			scenario: 'This page shows a phone number. Alice has one, Bob does not.',
			task: 'Run the program, then repair the `User` interface. Both lines must be printed.',
			hint: 'A question mark after a field name makes the field optional: `field?: string`.',
			lessons: [
				'A `?` after the name says that a field may be absent. The type now describes the real data. In return, the compiler makes you plan for the gap: here, `?? \'no phone\'` does it.'
			],
			controls: {
				without: 'Someone without `phone` is still refused. Bob has none: the field must be optional.',
				with: 'Someone with a phone number is refused. The field must accept text.',
				'wrong-type':
					'`phone: false` passes too: this type accepts anything. A phone number is text.',
				'unknown-field':
					'`fone` passes too, despite the typo. Declare the `phone` field and nothing else.',
				whole: 'Someone without a name or an email address passes too. Only `phone` may be absent.'
			}
		},
		partial: {
			short: 'The update',
			title: 'Change one field, send one field',
			scenario: 'Alice changes her email address. Yet `updateUser` asks for her whole profile.',
			task: 'Run the program, then repair the function, not the call. It must accept any part of the profile.',
			hint: 'TypeScript has a built-in type that makes every field of another type optional: `Partial<…>`.',
			lessons: [
				'`Partial<User>` starts from `User` and makes every field optional. When `User` gains a field, the update knows it too. A list written by hand works today, but has to be kept in step.'
			],
			controls: {
				'other-field':
					'The function still refuses a change of name and bio. It must accept any part of the profile.',
				'wrong-type':
					'`email: false` passes too: the function checks nothing. The fields that are present must keep their type.',
				whole:
					'After the update, a name, an email address or a bio may now be missing. `User` must keep all its fields: relax `changes` only.',
				'unknown-field':
					'A call with a typo in the name of a field passes too. The function must accept the fields of `User` and nothing else.',
				start:
					'The function also accepts an incomplete starting profile. `User` must keep all its fields: relax `changes` only.',
				user: '`User` now accepts an incomplete profile. It must keep all its fields: relax `changes` only.',
				'other-change':
					'The email changes, but `updateUser` loses a change of name or bio. Every field received must be applied.'
			}
		}
	}
};

const fr: TourCopy = {
	title: 'Trois réparations en TypeScript',
	intro:
		"Trois programmes cassés. Lancez-les, lisez l'erreur, réparez. Rien à installer, aucun compte à créer.",
	privacy:
		"Votre code s'exécute dans ce navigateur et n'est enregistré qu'ici. Il n'est envoyé nulle part.",
	steps: 'Réparations',
	step: (n, total) => `Réparation ${n} sur ${total}`,
	repaired: 'réparé',
	editor: 'Code à réparer',
	run: 'Exécuter',
	shortcut: 'Ctrl ou Cmd + Entrée',
	loading: 'Chargement du compilateur TypeScript : environ 1 Mo, une seule fois.',
	slow: 'La connexion est lente, le chargement continue. Vous pouvez déjà modifier le code.',
	running: 'Vérification et exécution…',
	loadFailed:
		"Le compilateur n'a pas pu être chargé. Votre code est toujours là. Vérifiez la connexion, puis relancez.",
	noScript:
		"Il faut JavaScript pour exécuter le code, et ce navigateur l'a désactivé. Vous pouvez quand même lire les trois programmes.",
	result: 'Résultat',
	empty: "Rien n'a encore tourné. Ce programme est cassé exprès : lancez-le pour voir l'erreur.",
	refused: (count) =>
		count === 1
			? 'Le compilateur refuse ce programme'
			: `Le compilateur refuse ce programme, ${count} erreurs`,
	line: (n) => `Ligne ${n}`,
	meaning: 'En clair',
	otherErrors: 'Aussi signalé',
	stopped: "Le programme s'est arrêté en route",
	stoppedText: "Le compilateur l'a laissé passer, mais il échoue pendant l'exécution.",
	anyNote: '`any` fait taire le compilateur. Il ne répare pas la valeur.',
	timeout: 'Arrêté après 2 secondes',
	timeoutText: "Le programme n'était pas terminé. Cherchez une boucle sans sortie.",
	compilerFailure: 'Le compilateur a abandonné',
	compilerFailureText: "Il n'a pas pu traiter ce programme. Annulez votre dernière modification, puis relancez.",
	outputLimit: 'Arrêté : trop de texte',
	outputLimitText: 'Le programme a affiché plus de 10 000 caractères.',
	wrongOutput: "Il tourne, mais n'affiche pas ce qui est attendu",
	notYet: 'Il tourne, mais la réparation est incomplète',
	checks: {
		'other-data':
			"Le programme marche pour Alice, pas pour une autre personne. Le texte affiché doit venir des données, pas être écrit à la main.",
		'no-call':
			"Le bon texte s'affiche, mais la page ne le voit pas passer par `{name}`. Écrivez `{name}` directement comme une fonction, et gardez son appel.",
		data: "Pour vérifier, la page relance le programme avec une autre personne. Elle ne retrouve plus les données d'origine. Remettez-les, puis réparez le reste.",
		renamed: 'La page vérifie la fonction `{name}` et ne la trouve plus. Rendez-lui son nom.'
	},
	again: "Affiché avec d'autres données",
	changed: "Vous avez réparé ce programme, puis changé le code. Relancez-le pour le vérifier.",
	crashed: 'Le dernier programme a fait tomber la page',
	crashedText:
		"Il a sans doute rempli la mémoire. Votre code est toujours là, et rien n'a été relancé. Cherchez une liste ou un tableau qui grandit sans fin.",
	printed: 'Affiché',
	nothing: 'rien',
	wanted: 'Attendu',
	why: 'Pourquoi ça marche',
	hint: 'Indice',
	solution: 'Voir une réparation possible',
	tooLong: "Cet éditeur s'arrête à 5 000 caractères.",
	reset: 'Remettre le programme cassé',
	undoReset: 'Reprendre mon code',
	previous: 'Réparation précédente',
	next: 'Réparation suivante',
	finished: 'Les trois programmes marchent',
	finishedText:
		'Vous avez lu trois vraies erreurs de compilateur et supprimé leur cause. Les cinq parcours complets du projet sont écrits, mais pas encore ouverts.',
	source: 'Lire le code source sur GitHub',
	restart: 'Recommencer la visite',
	restartQuestion: 'Effacer votre code et vos réparations de ce navigateur ?',
	restartYes: 'Effacer et recommencer',
	restartNo: 'Garder',
	restarted: 'La visite repart du début.',
	resumed: 'Bon retour. Votre code et vos réparations sont toujours là.',
	storageBlocked:
		"Ce navigateur bloque l'enregistrement. La visite marche, mais votre code sera perdu quand vous quitterez la page.",
	explain: (error) => explainWith(frErrors, error),
	explainOther: frErrors.other,
	exercises: {
		argument: {
			short: "L'appel",
			title: 'Le message de bienvenue',
			scenario: 'Ce programme souhaite un bon retour à Alice. Il ne compile pas.',
			task: "Lancez-le et lisez l'erreur. Réparez ensuite l'appel de la dernière ligne, sans toucher à la fonction.",
			hint: "Regardez l'objet `user`. Lequel de ses champs est un texte ?",
			lessons: [
				"`displayName: string` est un contrat : la fonction n'accepte que du texte. Le compilateur vérifie chaque appel avant de lancer le programme. En JavaScript seul, l'échec serait venu plus tard, pendant l'exécution.",
				"Le contrat est respecté : vous donnez bien un texte. Mais le message salue « 42 ». Le compilateur vérifie les types, pas votre intention. Avec `user.name`, il saluerait Alice."
			],
			controls: {
				text: "La fonction n'accepte plus un simple texte comme `'Zoe'`. Rétablissez `displayName: string` et réparez l'appel.",
				number:
					"Le message s'affiche, mais `formatWelcome(42)` passe aussi : la fonction ne vérifie plus rien. Gardez `displayName: string` et réparez l'appel."
			}
		},
		property: {
			short: 'Le champ',
			title: 'Un champ que le type ne connaît pas',
			scenario: 'Cette page affiche un numéro de téléphone. Alice en a un, Bob non.',
			task: "Lancez le programme, puis réparez l'interface `User`. Les deux lignes doivent s'afficher.",
			hint: "Un point d'interrogation après le nom d'un champ le rend facultatif : `champ?: string`.",
			lessons: [
				"Un `?` après le nom annonce un champ parfois absent. Le type décrit maintenant les vraies données. En échange, le compilateur vous fait prévoir l'absence : ici, `?? 'no phone'` s'en charge."
			],
			controls: {
				without:
					"Une personne sans `phone` est encore refusée. Bob n'en a pas : le champ doit être facultatif.",
				with: 'Une personne avec un téléphone est refusée. Le champ doit accepter du texte.',
				'wrong-type':
					"`phone: false` passe aussi : ce type accepte n'importe quoi. Un numéro de téléphone est un texte.",
				'unknown-field':
					'`fone` passe aussi, malgré la faute. Déclarez le champ `phone`, et rien de plus.',
				whole: "Une personne sans nom ni e-mail passe aussi. Seul `phone` peut manquer."
			}
		},
		partial: {
			short: 'La mise à jour',
			title: 'Changer un champ sans tout renvoyer',
			scenario: "Alice change d'adresse e-mail. Pourtant, `updateUser` réclame son profil entier.",
			task: "Lancez le programme, puis réparez la fonction, pas l'appel. Elle doit accepter n'importe quelle partie du profil.",
			hint: "TypeScript fournit un type qui rend facultatifs tous les champs d'un autre : `Partial<…>`.",
			lessons: [
				"`Partial<User>` part de `User` et rend chaque champ facultatif. Si `User` gagne un champ, la mise à jour le connaît aussi. Une liste écrite à la main marche aujourd'hui, mais il faudra la tenir à jour."
			],
			controls: {
				'other-field':
					"La fonction refuse encore un changement de nom et de bio. Elle doit accepter n'importe quelle partie du profil.",
				'wrong-type':
					'`email: false` passe aussi : la fonction ne vérifie plus rien. Les champs présents doivent garder leur type.',
				whole:
					"Après la mise à jour, le nom, l'e-mail ou la bio peut maintenant manquer. `User` doit garder tous ses champs : n'assouplissez que `changes`.",
				'unknown-field':
					"Un appel avec une faute dans le nom d'un champ passe aussi. La fonction ne doit accepter que les champs de `User`.",
				start:
					"La fonction accepte aussi un profil de départ incomplet. `User` doit garder tous ses champs : n'assouplissez que `changes`.",
				user: "`User` accepte maintenant un profil incomplet. Il doit garder tous ses champs : n'assouplissez que `changes`.",
				'other-change':
					"L'e-mail change, mais `updateUser` perd un changement de nom ou de bio. Chaque champ reçu doit être appliqué."
			}
		}
	}
};

export const COPY: Record<SupportedLocale, TourCopy> = { en, fr: frenchSpaces(fr) };

/** Why a program that runs is not accepted yet. */
export function controlText(t: TourCopy, id: ExerciseId, control: string): string {
	const { uses } = EXERCISES.find((exercise) => exercise.id === id)!;
	return (t.exercises[id].controls[control] ?? t.checks[control]).replaceAll('{name}', uses);
}
