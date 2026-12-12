import { defineConfig } from "vite"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: { rollupOptions: {output: {manualChunks(id) {
    if(id.includes('/node_modules/three/')) return 'three'
    if(id.includes('/node_modules/react-dom/')) return 'react'
  }}}}
})
