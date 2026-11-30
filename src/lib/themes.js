'use client'
import { createContext, useContext, useEffect, useState } from 'react'

import { THEMES } from './themesData'
export { THEMES }

// ✅ Declarada DESPUÉS de THEMES para evitar el bug de hoisting con const
export function getThemeColors(themeName) {
  const vars = THEMES[themeName]?.vars
  if (!vars) return []
  return [
    vars['--accent-green'],
    vars['--accent-terra'],
    vars['--accent-blue'],
    vars['--accent-rose'],
    vars['--accent-violet'],
    vars['--accent-gold'],
  ].filter(Boolean)
}

const ThemeContext = createContext({ theme: 'linen', setTheme: () => { } })

export function ThemeProvider({ children }) {
  // Inicializa desde localStorage directamente para evitar flash
  const [theme, setThemeState] = useState(() => {
    if (typeof window === 'undefined') return 'linen'
    try {
      const saved = localStorage.getItem('ff-theme')
      if (saved && THEMES[saved]) return saved
    } catch (e) { }
    return 'linen'
  })



  useEffect(() => {
    const t = THEMES[theme]
    if (!t) return
    const root = document.documentElement
    Object.entries(t.vars).forEach(([key, val]) => root.style.setProperty(key, val))
    root.setAttribute('data-theme', theme)
    const pattern = t.vars['--bg-pattern']
    if (pattern) {
      document.body.style.backgroundImage = `url("${pattern}")`
      document.body.style.backgroundSize = t.vars['--bg-pattern-size'] || '360px'
      document.body.style.backgroundRepeat = 'repeat'
    } else {
      document.body.style.backgroundImage = ''
      document.body.style.backgroundSize = ''
      document.body.style.backgroundRepeat = ''
    }
    let meta = document.querySelector('meta[name="theme-color"]')
    if (!meta) {
      meta = document.createElement('meta')
      meta.name = 'theme-color'
      document.head.appendChild(meta)
    }
    meta.setAttribute('content', t.themeColor)

    window.dispatchEvent(new CustomEvent('theme-change'))
  }, [theme])

  function setTheme(t) {
    if (!THEMES[t]) return
    // Persistir: el script de layout.js lo lee antes del primer paint al recargar
    try { localStorage.setItem('ff-theme', t) } catch (e) { }
    setThemeState(t)
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
export function useTheme() {
  return useContext(ThemeContext)
}