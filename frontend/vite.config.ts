import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  base: "/emailer/",
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
      '/static': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})

// export default defineConfig({
//   base: "/emailer/",
//   plugins: [react()],
//   resolve: {
//     alias: {
//       '@': path.resolve(__dirname, './src'),
//     },
//   },
//   server: {
//     port: 5173,
//     proxy: {
//       '/api': {
//         target: 'http://phoenix687254.dev3sub2phx.databasede3phx.oraclevcn.com:9000',
//         changeOrigin: true,
//         secure: false,
//       },
//       '/static': {
//         target: 'http://phoenix687254.dev3sub2phx.databasede3phx.oraclevcn.com:9000',
//         changeOrigin: true,
//         secure: false,
//       },
//     },
//   },
// })
