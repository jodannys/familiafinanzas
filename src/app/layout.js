import './globals.css'
import { Inter, DM_Serif_Display, Sacramento, Source_Sans_3 } from 'next/font/google'
import { ThemeProvider } from '@/lib/themes'
import { THEMES } from '@/lib/themesData'
import { CurrencyProvider } from '@/lib/CurrencyContext'

// Fuentes con next/font: se descargan al compilar y se sirven desde la propia web.
// Antes se cargaban con @import de Google Fonts en globals.css, que bloqueaba el
// primer pintado (pantalla en blanco al recargar con poca cobertura).
const inter = Inter({ subsets: ['latin'], weight: ['300', '400', '500', '600', '700'], variable: '--font-inter', display: 'swap' })
const dmSerif = DM_Serif_Display({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' })
const sacramento = Sacramento({ subsets: ['latin'], weight: '400', variable: '--font-script', display: 'swap' })
const sourceSans = Source_Sans_3({ subsets: ['latin'], weight: ['800', '900'], style: ['italic'], variable: '--font-marca', display: 'swap' })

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
  title: 'Economía del Hogar',
  description: 'Gestión inteligente de los gastos del hogar',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Economía del Hogar',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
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
        <meta name="apple-mobile-web-app-title" content="Economía del Hogar" />
        <link rel="apple-touch-icon" href="/icon.svg" />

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