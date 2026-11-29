'use client'
import { ChevronDown, ChevronRight } from 'lucide-react'

// Filtros de la vista de edición
export const FILTROS_CAT = [
  { v: 'todas', l: 'Todas' },
  { v: 'sin', l: 'Sin presupuesto' },
  { v: 'con', l: 'Con presupuesto' },
  { v: 'excedidas', l: 'Excedidas' },
]

const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Aplica búsqueda + filtro. Devuelve [{ cat, subs }] solo con lo visible. */
export function filtrarCategorias(cats, subcategorias, { busqueda, filtro, montosCats, gastoPorSub }) {
  const q = norm(busqueda.trim())
  return cats.map(cat => {
    const todas = subcategorias.filter(s => s.categoria_id === cat.id)
    const catCoincide = q && norm(cat.nombre).includes(q)
    const subs = todas.filter(sub => {
      if (q && !catCoincide && !norm(sub.nombre).includes(q)) return false
      const pres = parseFloat(montosCats[sub.id]) || 0
      const gast = gastoPorSub[sub.id] || 0
      if (filtro === 'sin') return pres <= 0
      if (filtro === 'con') return pres > 0
      if (filtro === 'excedidas') return pres > 0 && gast > pres
      return true
    })
    const visible = subs.length > 0 || (!q && filtro === 'todas')
    return visible ? { cat, subs, total: todas.length } : null
  }).filter(Boolean)
}

/**
 * Lista compacta de categorías de un bloque: cada categoría plegada muestra su resumen;
 * al abrirla, cada subcategoría es una fila con su importe editable.
 */
export default function ListaCategorias({
  items, montosCats, setMontosCats, guardar, gastoPorSub, formatCurrency,
  abiertas, toggle, forzarAbiertas,
}) {
  if (items.length === 0) {
    return <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', padding: '4px 2px' }}>Sin resultados en este bloque</p>
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {items.map(({ cat, subs, total }) => {
        const abierta = forzarAbiertas || abiertas.has(cat.id)
        const totalPres = subs.reduce((s, sub) => s + (parseFloat(montosCats[sub.id]) || 0), 0)
        const totalGast = subs.reduce((s, sub) => s + (gastoPorSub[sub.id] || 0), 0)
        const conPres = subs.filter(sub => (parseFloat(montosCats[sub.id]) || 0) > 0).length
        const diff = totalPres - totalGast
        const pctUsado = totalPres > 0 ? Math.min(100, (totalGast / totalPres) * 100) : 0

        return (
          <div key={cat.id} style={{ borderRadius: 12, border: '1px solid var(--border-glass)', overflow: 'hidden' }}>
            {/* Cabecera plegable */}
            <button type="button" onClick={() => toggle(cat.id)}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 8,
                padding: '9px 12px', background: 'var(--bg-secondary)', border: 'none', cursor: 'pointer', textAlign: 'left',
              }}>
              {abierta
                ? <ChevronDown size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                : <ChevronRight size={14} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />}
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: cat.color, flexShrink: 0 }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {cat.nombre}
                </span>
                <span style={{ display: 'block', fontSize: 10, color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                  {formatCurrency(totalGast)} de {formatCurrency(totalPres)} · {conPres}/{total} con importe
                </span>
              </span>
              {totalPres > 0 && (
                <span style={{
                  fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, flexShrink: 0,
                  fontVariantNumeric: 'tabular-nums',
                  background: `color-mix(in srgb, ${diff >= 0 ? 'var(--accent-green)' : 'var(--accent-rose)'} 10%, transparent)`,
                  color: diff >= 0 ? 'var(--accent-green)' : 'var(--accent-rose)',
                }}>
                  {diff >= 0 ? '+' : '−'}{formatCurrency(Math.abs(diff))}
                </span>
              )}
            </button>
            {totalPres > 0 && (
              <div style={{ height: 2, background: 'var(--progress-track)' }}>
                <div style={{ height: '100%', width: `${pctUsado}%`, background: pctUsado >= 100 ? 'var(--accent-rose)' : cat.color }} />
              </div>
            )}

            {/* Subcategorías: una fila compacta cada una */}
            {abierta && (
              subs.length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', padding: '10px 14px' }}>
                  Sin subcategorías — añade en Configuración
                </p>
              ) : subs.map((sub, i) => {
                const gast = gastoPorSub[sub.id] || 0
                const pres = parseFloat(montosCats[sub.id]) || 0
                const over = pres > 0 && gast > pres
                const pct = pres > 0 ? Math.min(100, (gast / pres) * 100) : 0
                return (
                  <div key={sub.id} style={{ padding: '7px 12px 7px 34px', borderTop: i > 0 ? '1px solid var(--border-glass)' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {sub.nombre}
                        </span>
                        <span style={{ display: 'block', fontSize: 10, fontVariantNumeric: 'tabular-nums', color: over ? 'var(--accent-rose)' : 'var(--text-muted)' }}>
                          Gastado {gast > 0 ? formatCurrency(gast) : '—'}
                          {over ? ` · excedido ${formatCurrency(gast - pres)}` : ''}
                        </span>
                      </span>
                      <input
                        type="number" inputMode="decimal" step="0.01" min="0" placeholder="0"
                        aria-label={`Presupuesto ${sub.nombre}`}
                        value={montosCats[sub.id] ?? ''}
                        onChange={e => setMontosCats(prev => ({ ...prev, [sub.id]: e.target.value }))}
                        onBlur={e => guardar(sub.id, e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && e.target.blur()}
                        onFocus={e => e.target.select()}
                        style={{
                          width: 92, flexShrink: 0, textAlign: 'right',
                          padding: '6px 8px', borderRadius: 8,
                          background: 'var(--input-bg)', border: '1px solid var(--border-glass)', outline: 'none',
                          fontSize: 13, fontWeight: 700, color: cat.color, fontVariantNumeric: 'tabular-nums',
                        }}
                      />
                    </div>
                    {pres > 0 && (
                      <div style={{ marginTop: 5, height: 2, borderRadius: 999, overflow: 'hidden', background: 'var(--progress-track)' }}>
                        <div style={{ height: '100%', width: `${pct}%`, background: over ? 'var(--accent-rose)' : cat.color }} />
                      </div>
                    )}
                  </div>
                )
              })
            )}
          </div>
        )
      })}
    </div>
  )
}
