import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const localServer = { port: 6127, strictPort: true };

export default defineConfig({
  base: './',
  plugins: [react()],
  server: localServer,
  preview: localServer,
});
