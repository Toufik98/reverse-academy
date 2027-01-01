import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/**
 * The tour writes this script in an <iframe srcdoc>, which inherits the policy of the page.
 * It never changes between two builds of the same source: its hash is enough to allow it.
 */
const frame = readFileSync(new URL('./src/lib/visite/frame.js', import.meta.url));
const frameHash = createHash('sha256').update(frame).digest('base64');

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({
			out: 'build',
			precompress: true,
			envPrefix: ''
		}),
		paths: {
			base: process.env.BASE_PATH || '',
			// Pages build addresses from `base`: it must be the same on the server and in the browser.
			relative: false
		},
		// The only content security policy, sent by the site itself: no proxy has to repeat it.
		// SvelteKit adds to script-src a nonce that changes with every response.
		csp: {
			mode: 'auto',
			directives: {
				'default-src': ['self'],
				'script-src': ['self', `sha256-${frameHash}`],
				// The sandbox of the tour starts its workers from blob: addresses.
				'worker-src': ['blob:'],
				// Svelte writes style attributes.
				'style-src': ['self', 'unsafe-inline'],
				'img-src': ['self', 'data:'],
				'font-src': ['self'],
				'connect-src': ['self'],
				'object-src': ['none'],
				'base-uri': ['self'],
				'form-action': ['self'],
				'frame-ancestors': ['none']
			}
		},
		alias: {
			$design: 'src/design',
			$components: 'src/lib/components',
			$stores: 'src/lib/stores',
			$engine: 'src/lib/engine',
			$types: 'src/lib/types',
			$schemas: 'src/schemas'
		}
	}
};

export default config;
