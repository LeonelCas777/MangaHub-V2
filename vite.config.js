import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// URL pública del sitio. Se toma de SITE_URL o, en Vercel, del dominio de producción.
const rawSite = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || ''
const SITE_URL = rawSite
  ? (rawSite.startsWith('http') ? rawSite : `https://${rawSite}`).replace(/\/+$/, '')
  : ''

// Inyecta canonical/og:url/og:image absolutos y genera robots.txt + sitemap.xml
// únicamente si se conoce la URL pública (las redes sociales exigen URLs absolutas).
function seoPlugin() {
  return {
    name: 'kurogane-seo',
    transformIndexHtml(html) {
      const canonical = SITE_URL ? `<link rel="canonical" href="${SITE_URL}/" />` : ''
      const og = SITE_URL
        ? [
            `<meta property="og:url" content="${SITE_URL}/" />`,
            `<meta property="og:image" content="${SITE_URL}/og-image.png" />`,
            `<meta property="og:image:width" content="1200" />`,
            `<meta property="og:image:height" content="630" />`,
            `<meta name="twitter:image" content="${SITE_URL}/og-image.png" />`,
          ].join('\n    ')
        : ''
      return html
        .replace('<!--SITE_URL_CANONICAL-->', canonical)
        .replace('<!--SITE_URL_OG-->', og)
    },
    generateBundle() {
      const robots = SITE_URL
        ? `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
        : `User-agent: *\nAllow: /\nDisallow: /api/\n`
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      if (SITE_URL) {
        const today = new Date().toISOString().slice(0, 10)
        const sitemap =
          `<?xml version="1.0" encoding="UTF-8"?>\n` +
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
          `  <url><loc>${SITE_URL}/</loc><lastmod>${today}</lastmod></url>\n` +
          `  <url><loc>${SITE_URL}/privacidad.html</loc><lastmod>${today}</lastmod></url>\n` +
          `</urlset>\n`
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
      }
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), seoPlugin()],
})
