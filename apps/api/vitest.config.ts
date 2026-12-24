import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	resolve: {
		alias: {
			'@beauty/contract': fileURLToPath(
				new URL('../../packages/contract/src/index.ts', import.meta.url),
			),
		},
	},
	test: { include: ['test/**/*.test.ts'], testTimeout: 15_000, hookTimeout: 30_000 },
});
