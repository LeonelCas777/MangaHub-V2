# Kurogane - Landing

Landing de Kurogane (mayorista de manga). React 19 + Vite + Tailwind 4, con una función serverless (`api/subscribe.js`) que registra emails en Brevo.

## Desarrollo

```bash
npm install
npm run dev      # servidor de desarrollo
npm run lint     # ESLint
npm run build    # build de producción en dist/
```

## Variables de entorno

Ver `.env.example`. En Vercel configurarlas en *Project Settings → Environment Variables*:

| Variable | Uso |
| --- | --- |
| `BREVO_API_KEY` | API key de Brevo (solo servidor) |
| `BREVO_LIST_ID` | ID numérico de la lista de contactos |
| `BREVO_DOI_TEMPLATE_ID` | ID de la plantilla de confirmación (doble opt-in). Sin esto, el alta es directa |
| `SITE_URL` | (opcional) URL pública; por defecto `https://kuroganestore.com`. Genera canonical, Open Graph, `robots.txt`, `sitemap.xml` y la redirección tras confirmar |

## Estructura

- `src/App.jsx`: toda la página (datos, secciones y componentes).
- `api/subscribe.js`: alta de suscriptores (honeypot, límite por IP, validación de origen).
- `public/`: imágenes (WebP), íconos, manifest y `privacidad.html`.
- `vercel.json`: headers de seguridad y caché.

## Pendientes de contenido

- Reemplazar `WA_BASE` en `src/App.jsx` por `https://wa.me/<número>` si se quiere un enlace directo.
- Revisar la política de privacidad (`public/privacidad.html`) con asesoría legal y agregar datos fiscales/de contacto.
- Confirmar que los testimonios, las cifras ("+2500 títulos", "menos de 24hs") y el uso de la marca IVREA sean verificables.
