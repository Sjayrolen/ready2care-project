// Never prefix secret env vars with VITE_ — they will be exposed in the client bundle
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const previewHost = process.env.LOCUS_PREVIEW_HOST;
const apiProxyTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:4100';

export default defineConfig({
	plugins: [react()],
	resolve: {
		dedupe: ['react', 'react-dom'],
	},
	server: {
		host: '0.0.0.0',
		strictPort: true,
		allowedHosts: true,
		proxy: {
			'/api': apiProxyTarget,
		},
		hmr: previewHost
			? {
					host: previewHost,
					clientPort: 443,
					protocol: 'wss',
				}
			: undefined,
	},
});
