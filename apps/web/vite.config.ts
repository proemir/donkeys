import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // göreli yollar: site hangi alt adreste olursa olsun (örn. kullanici.github.io/donkeys/) çalışır
  base: './',
  // Cloudflare Tunnel ile geliştirme sunucusunu telefondan denemek için
  server: { allowedHosts: ['.trycloudflare.com'] },
})
