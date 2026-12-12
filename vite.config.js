import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Statik site olarak yayınlanabilmesi için göreli taban yolu kullanılır.
export default defineConfig({
  plugins: [react()],
  base: './',
  test: {
    environment: 'node',
    include: ['src/**/*.test.js'],
  },
});
