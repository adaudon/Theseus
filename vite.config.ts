import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' lets the built site be served from any sub-path (GitHub/GitLab Pages, nginx, a file share).
export default defineConfig({
  base: './',
  plugins: [react()],
})
