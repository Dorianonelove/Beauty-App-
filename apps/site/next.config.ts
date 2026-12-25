import type { NextConfig } from 'next';

// The site is plain static files: `npm run build` writes them to `out/`, ready for any hosting.
const config: NextConfig = {
	output: 'export',
	// Writes `ru/index.html`, which any static host serves at `/ru/`.
	trailingSlash: true,
	// The styles are small; putting them into the page saves a request before the first paint.
	experimental: { inlineCss: true },
};

export default config;
