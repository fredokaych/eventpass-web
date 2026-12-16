import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The dashboard is a single-page app: every route is rendered by React Router,
// so vercel.json rewrites unknown paths back to index.html.
export default defineConfig({
  plugins: [react()],
});
