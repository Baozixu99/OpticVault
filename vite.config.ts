import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

import { deployment } from './scripts/deployment'

export default defineConfig(({ mode }) => {
  const { base, origin } = deployment(mode)
  return {
    base,
    define: { 'import.meta.env.VITE_PUBLIC_URL': JSON.stringify(origin) },
    plugins: [react(), tailwindcss()],
    build: {
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.endsWith('/three.core.js')) return 'three-core'
            if (id.includes('/node_modules/three/')) return 'three-renderer'
            if (id.includes('/node_modules/react-dom/')) return 'react'
          },
        },
      },
    },
  }
})
