import './globals.css'
import localFont from 'next/font/local'
import { ThemeProvider } from '@/lib/themes'
import { THEMES } from '@/lib/themesData'
import { CurrencyProvider } from '@/lib/CurrencyContext'

// Fuentes guardadas en el propio proyecto (src/fonts, licencia OFL) y servidas desde la web.
// - Antes: @import de Google Fonts en globals.css, que bloqueaba el primer pintado
//   (pantalla en blanco al recargar con poca cobertura).
// - No se usa next/font/google porque obliga a descargar de Google al compilar y en Vercel fallaba.
const inter = localFont({
  src: '../fonts/inter-normal-300-700.woff2', weight: '300 700', style: 'normal',
  variable: '--font-inter', display: 'swap',
})
const dmSerif = localFont({
  src: [
    { path: '../fonts/dm-serif-display-normal-400.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/dm-serif-display-italic-400.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--font-serif', display: 'swap',
})
const sacramento = localFont({
  src: '../fonts/sacramento-normal-400.woff2', weight: '400', style: 'normal',
  variable: '--font-script', display: 'swap',
})
const sourceSans = localFont({
  src: '../fonts/source-sans-3-italic-800-900.woff2', weight: '800 900', style: 'italic',
  variable: '--font-marca', display: 'swap', preload: false,
})

// Script que aplica el tema guardado antes del primer pintado (sin parpadeo).
// Se genera desde themesData.js: todos los temas, incluidos los nuevos, entran solos.
function buildThemeScript() {
  const T = {}
  Object.entries(THEMES).forEach(([key, t]) => {
    T[key] = { ...t.vars, themeColor: t.themeColor }
  })
  return `
(function() {
  var T = ${JSON.stringify(T)};
  var saved = 'linen';
  try { saved = localStorage.getItem('ff-theme') || 'linen'; } catch(e) {}
  var t = T[saved] || T['linen'];
  var r = document.documentElement;
  r.setAttribute('data-theme', saved);
  for (var k in t) {
    if (k !== 'themeColor') r.style.setProperty(k, t[k]);
  }
  r.style.backgroundColor = t['--bg-primary'];
  var meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = t.themeColor;
  document.head.appendChild(meta);
})();`
}
export const metadata = {
  title: 'Finanzas Personales',
  description: 'Gestión inteligente de los gastos del hogar',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Finanzas Personales',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
}

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
}

export default function RootLayout({ children }) {
  return (
    <html lang="es" suppressHydrationWarning className={`${inter.variable} ${dmSerif.variable} ${sacramento.variable} ${sourceSans.variable}`}>
      <head>
        {/* FIX 1: eliminado <link rel="manifest"> duplicado — metadata lo inyecta */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Finanzas Personales" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

        {/* Aplica el tema guardado ANTES del primer paint para evitar flash */}
        <script dangerouslySetInnerHTML={{ __html: buildThemeScript() }} />
      </head>


      <body suppressHydrationWarning>
        <ThemeProvider>
          <CurrencyProvider>
            {children}
          </CurrencyProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}