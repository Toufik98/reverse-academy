import adapter from '@sveltejs/adapter-node';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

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
