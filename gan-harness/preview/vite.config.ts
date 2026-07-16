import { resolve } from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * 프리뷰 하네스 전용 vite 설정 — 프로덕션(electron.vite.config.ts)과 완전히 분리.
 * 이 config의 root는 preview 폴더뿐이라 프로덕션 빌드에 끌려들어가지 않는다.
 * 실행: npx vite --config gan-harness/preview/vite.config.ts --port 5183
 */
export default defineConfig({
  root: __dirname,
  resolve: {
    alias: {
      '@renderer': resolve(__dirname, '../../src/renderer/src'),
      '@shared': resolve(__dirname, '../../src/shared')
    }
  },
  server: {
    port: 5183,
    strictPort: true
  },
  plugins: [react()]
})
