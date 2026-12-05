import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// VITE_BASE is set only by the deploy workflow (.github/workflows/deploy.yml): GitHub Pages serves this project from
// /project-5/, not from the root. Locally it is unset, so `npm run dev` and `npm run preview` stay at "/".
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
})
