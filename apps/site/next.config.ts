import type { NextConfig } from 'next';

// The site is plain static files: `npm run build` writes them to `out/`, ready for any hosting.
const config: NextConfig = {
	output: 'export',
};

export default config;
