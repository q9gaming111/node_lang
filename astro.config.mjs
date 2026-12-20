import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: process.env.BASE_PATH || '/',
  server: {
    port: 4321,
  },
  vite: {
    plugins: [tailwindcss()],
  },
})
