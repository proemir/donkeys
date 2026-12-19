import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Cloudflare Tunnel ile geliştirme sunucusunu telefondan denemek için
  server: { allowedHosts: ['.trycloudflare.com'] },
})
