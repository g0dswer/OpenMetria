import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  base: './',
  plugins: [react(), tailwind()],
  test: { include: ['tests/**/*.test.ts'], coverage: { include: ['src/engine.ts', 'src/gas.ts'] } },
})
