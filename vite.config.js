import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    port: 3000,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/storage'],
          'vendor-charts': ['chart.js'],
          'vendor-icons': ['lucide-react'],
          'vendor-export': ['jspdf', 'html2canvas'],
          'vendor-xlsx': ['xlsx'],
          'vendor-pdfjs': ['pdfjs-dist']
        }
      }
    }
  }
});
