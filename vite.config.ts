/*
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
})
*/


import { previewPlugin } from './src/domain-designer/previewPlugin.ts'
import { fileURLToPath } from 'node:url'
import { erPreviewPlugin } from './src/er-designer/previewPlugin.ts'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  server:{
    proxy:{
      '/api':{
        target:'http://localhost:3001',
        changeOrigin:true,
      }
    }
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    previewPlugin(),
    erPreviewPlugin(),
  ],
})
