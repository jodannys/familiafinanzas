'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import {
  LayoutDashboard, ArrowLeftRight, PieChart, Target,
  MoreHorizontal, TrendingUp, Wallet, CircleDollarSign,
  CreditCard, Settings2, BarChart3, X, CalendarDays, Plus, Home, Users,
} from 'lucide-react'

const LEFT_TABS = [
  { href: '/', label: 'Inicio', icon: LayoutDashboard },
  { href: '/gastos', label: 'Gastos', icon: ArrowLeftRight },
]

const RIGHT_TABS = [
  { href: '/agenda', label: 'Agenda', icon: CalendarDays },
]

const MORE_SECTIONS = [
  {
    title: 'Finanzas',
    emoji: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 6v12M9 9h4.5a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3H15" />
      </svg>
    ),
    estilo: 'icono',   // recuadro neutro con icono grande de color
    items: [
      { href: '/sobres', label: 'Gastos Diarios', corto: 'Diario', icon: Wallet, color: 'var(--accent-terra)' },
      { href: '/tarjetas', label: 'Tarjetas', icon: CreditCard, color: 'var(--accent-blue)' },
      { href: '/deudas', label: 'Deudas', icon: CircleDollarSign, color: 'var(--accent-rose)' },
    ],
  },
  {
    title: 'Crecer',
    emoji: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
        <polyline points="16 7 22 7 22 13" />
      </svg>
    ),
    estilo: 'tinte',   // recuadro teñido con el color del módulo
    items: [
      { href: '/metas', label: 'Metas', icon: Target, color: 'var(--accent-green)' },
      { href: '/inversiones', label: 'Inversiones', corto: 'Inversión', icon: TrendingUp, color: 'var(--accent-violet)' },
      { href: '/inmuebles', label: 'Inmuebles', icon: Home, color: 'var(--accent-gold)' },
    ],
  },
  {
    title: 'Ver más',
    estilo: 'fila',    // filas con el icono a la izquierda, de 2 en 2
    emoji: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
    items: [
      { href: '/presupuesto', label: 'Presupuesto', corto: 'Presup.', icon: PieChart },
      { href: '/reportes', label: 'Reportes', icon: BarChart3 },
      { href: '/familia', label: 'Familia', icon: Users },
      { href: '/ajustes', label: 'Ajustes', icon: Settings2 },
    ],
  },
]



function NavTab({ href, label, icon: Icon, active }) {
  return (
    <Link href={href}
      className="flex-1 min-w-0 flex flex-col items-center justify-center active:scale-90 transition-all"
      style={{ textDecoration: 'none', height: 72, gap: 4 }}>
      <TabContenido icon={Icon} label={label} active={active} />
    </Link>
  )
}

/** Icono + texto + rayita de la pestaña (mismo diseño para enlaces y para "Más") */
function TabContenido({ icon: Icon, label, active }) {
  return (
    <>
      <Icon size={22} strokeWidth={active ? 2.4 : 1.9}
        style={{ color: active ? 'var(--text-primary)' : 'var(--text-secondary)', transition: 'color 0.2s' }} />
      <span style={{
        fontSize: 12, fontWeight: active ? 700 : 500, lineHeight: 1.3,
        color: active ? 'var(--text-primary)' : 'var(--text-secondary)', transition: 'color 0.2s',
        whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%', padding: '0 2px',
      }}>
        {label}
      </span>
      <div style={{
        width: active ? 16 : 0, height: 3, borderRadius: 9999,
        background: 'var(--accent-main)',
        transition: 'width 0.25s cubic-bezier(0.34, 1.56, 0.64, 1)',
      }} />
    </>
  )
}

export default function BottomNav({ onFABClick, paisUsuario = 'ES', tieneFamilia = true }) {
  const pathname = usePathname()
  const [showMore, setShowMore] = useState(false)

  const MORE_ITEMS = MORE_SECTIONS
  .flatMap(s => s.items)
  .filter(item => item.href !== '/inmuebles' || paisUsuario === 'ES')
  .filter(item => item.href !== '/familia' || tieneFamilia)
  
  const activeMoreItem = MORE_ITEMS.find(item => pathname === item.href)
  const MoreIcon = activeMoreItem ? activeMoreItem.icon : MoreHorizontal
  // Nombre corto en la pestaña (los largos como "Presupuesto" no caben y bajaban a dos líneas)
  const moreLabel = activeMoreItem ? (activeMoreItem.corto || activeMoreItem.label) : 'Más'
  const isMoreActive = !!activeMoreItem || showMore

  return (
    <>
      {/* ── Sheet iOS-style ── */}
      {showMore && (
        <>
          {/* Overlay con blur */}
          <div
            className="lg:hidden fixed inset-0 z-[90]"
            style={{
              background: 'color-mix(in srgb, var(--bg-dark-card), transparent 40%)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
            onClick={() => setShowMore(false)}
          />

          {/* Sheet */}
          <div
            className="lg:hidden fixed left-0 right-0 z-[100]"
            style={{
              bottom: 0,
              borderRadius: '28px 28px 0 0',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-glass)',
              borderBottom: 'none',
              boxShadow: '0 -8px 40px color-mix(in srgb, var(--bg-dark-card) 30%, transparent)',
              animation: 'sheet-up 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
              paddingBottom: 'max(env(safe-area-inset-bottom), 24px)',
            }}
          >
            {/* Handle */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '14px 0 4px' }}>
              <div style={{
                width: 44, height: 5, borderRadius: 99,
                background: 'color-mix(in srgb, var(--text-muted) 25%, transparent)',
              }} />
            </div>

            {/* Header */}
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              padding: '8px 20px 16px',
            }}>
              <p style={{
                fontSize: 22, fontWeight: 800, color: 'var(--text-primary)',
                letterSpacing: '-0.03em', lineHeight: 1,
              }}>
                Módulos
              </p>
              <button
                onClick={() => setShowMore(false)}
                aria-label="Cerrar"
                style={{
                  width: 34, height: 34, borderRadius: 99, border: 'none',
                  background: 'var(--bg-secondary)', color: 'var(--text-muted)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer',
                }}>
                <X size={16} strokeWidth={2.25} />
              </button>
            </div>

            {/* Secciones */}
            <div style={{ padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 18 }}>
              {MORE_SECTIONS.map(section => {
                // 1. Filtramos los items de esta sección según el país
                const filteredItems = section.items.filter(
                  item => item.href !== '/inmuebles' || paisUsuario === 'ES'
                ).filter(
                  item => item.href !== '/familia' || tieneFamilia // ← agregar esto
                )
                // 2. Si después de filtrar la sección se queda vacía, no la renderizamos
                if (filteredItems.length === 0) return null;

                return (
                  <div key={section.title}>
                    {/* Título de sección */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10, paddingLeft: 2 }}>
                      <span style={{ color: 'var(--text-primary)', display: 'flex' }}>{section.emoji}</span>
                      <p style={{
                        fontSize: 11, fontWeight: 800, letterSpacing: '0.06em', lineHeight: 1,
                        textTransform: 'uppercase', color: 'var(--text-primary)',
                      }}>
                        {section.title}
                      </p>
                    </div>

                    {section.estilo === 'fila' ? (
                      /* Filas: icono a la izquierda, de 2 en 2 */
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
                        {filteredItems.map(({ href, label, icon: Icon }) => {
                          const active = pathname === href
                          return (
                            <Link key={href} href={href} onClick={() => setShowMore(false)}
                              className="active:scale-95"
                              style={{
                                display: 'flex', alignItems: 'center', gap: 12,
                                height: 46, padding: '0 14px', borderRadius: 16, textDecoration: 'none',
                                background: 'var(--bg-secondary)',
                                border: `1.5px solid ${active ? 'color-mix(in srgb, var(--accent-main) 45%, transparent)' : 'transparent'}`,
                                transition: 'all 0.15s',
                              }}>
                              <Icon size={19} strokeWidth={1.75} style={{ color: active ? 'var(--accent-main)' : 'var(--text-primary)', flexShrink: 0 }} />
                              <span style={{ fontSize: 13, fontWeight: active ? 700 : 500, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                                {label}
                              </span>
                            </Link>
                          )
                        })}
                      </div>
                    ) : (
                      /* Recuadros grandes: icono de color (Finanzas) o recuadro teñido (Crecer) */
                      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${filteredItems.length}, 1fr)`, gap: 10 }}>
                        {filteredItems.map(({ href, label, icon: Icon, color }) => {
                          const active = pathname === href
                          const teñido = section.estilo === 'tinte'
                          return (
                            <Link key={href} href={href} onClick={() => setShowMore(false)}
                              className="active:scale-95"
                              style={{
                                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                gap: 8, minHeight: 88, padding: '12px 6px', borderRadius: 18, textDecoration: 'none',
                                background: teñido
                                  ? `color-mix(in srgb, ${color} 20%, var(--bg-card))`
                                  : 'var(--bg-secondary)',
                                border: `1.5px solid ${active
                                  ? 'color-mix(in srgb, var(--accent-main) 45%, transparent)'
                                  : teñido ? `color-mix(in srgb, ${color} 22%, transparent)` : 'transparent'}`,
                                transition: 'all 0.15s',
                              }}>
                              <Icon size={28} strokeWidth={1.6} style={{ color }} />
                              <span style={{
                                fontSize: 13, fontWeight: active ? 700 : 500, color: 'var(--text-primary)',
                                textAlign: 'center', lineHeight: 1.2,
                              }}>
                                {label}
                              </span>
                            </Link>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

          </div>
        </>
      )}

      {/* ── Barra inferior: píldora de cristal (colores del tema) ── */}
      <div className="lg:hidden fixed z-[80]" style={{
        bottom: 'calc(env(safe-area-inset-bottom) + 10px)',
        left: 12, right: 12,
      }}>
        <div className="flex items-center justify-around"
          style={{
            height: 72, borderRadius: 36,
            background: 'color-mix(in srgb, var(--bg-card) 72%, transparent)',
            backdropFilter: 'blur(24px) saturate(1.4)', WebkitBackdropFilter: 'blur(24px) saturate(1.4)',
            border: '1px solid color-mix(in srgb, var(--bg-card) 55%, var(--border-glass))',
            // Brillo en el borde superior + sombra suave
            boxShadow: 'inset 0 1px 0 color-mix(in srgb, var(--bg-card) 90%, transparent), var(--shadow-xl)',
          }}>

          <div className="flex flex-1 min-w-0 justify-around">
            {LEFT_TABS.map(tab => (
              <NavTab key={tab.href} {...tab} active={pathname === tab.href} />
            ))}
          </div>

          {/* Botón + central: halo claro, relleno del color principal, aro interior y volumen */}
          <div className="relative -top-6 flex-shrink-0">
            <div className="flex items-center justify-center rounded-full"
              style={{
                width: 80, height: 80,
                background: 'color-mix(in srgb, var(--bg-card) 80%, transparent)',
                backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)',
                border: '1px solid color-mix(in srgb, var(--bg-card) 60%, var(--border-glass))',
                boxShadow: 'var(--shadow-lg)',
              }}>
              <button
                onClick={onFABClick}
                aria-label="Añadir"
                className="active:scale-90 transition-all flex items-center justify-center rounded-full"
                style={{
                  width: 62, height: 62, border: 'none', cursor: 'pointer',
                  // Volumen: luz arriba a la izquierda, sombra abajo (mezclas del color principal)
                  background: 'radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--accent-main) 82%, var(--bg-card)) 0%, var(--accent-main) 55%, color-mix(in srgb, var(--accent-main) 85%, var(--text-primary)) 100%)',
                  boxShadow: [
                    'inset 0 0 0 3px color-mix(in srgb, var(--accent-main) 70%, var(--bg-card))', // aro interior
                    'inset 0 -3px 6px color-mix(in srgb, var(--text-primary) 18%, transparent)',  // sombra interior
                    '0 6px 16px color-mix(in srgb, var(--accent-main) 45%, transparent)',        // sombra de color
                  ].join(', '),
                  color: 'color-mix(in srgb, var(--accent-main) 25%, var(--bg-card))',
                }}>
                <Plus size={30} strokeWidth={3} />
              </button>
            </div>
          </div>

          <div className="flex flex-1 min-w-0 justify-around">
            {RIGHT_TABS.map(tab => (
              <NavTab key={tab.href} {...tab} active={pathname === tab.href} />
            ))}

            {/* Botón Más */}
            <button
              onClick={() => setShowMore(s => !s)}
              className="flex-1 min-w-0 flex flex-col items-center justify-center active:scale-90 transition-all"
              style={{ background: 'none', border: 'none', cursor: 'pointer', height: 72, gap: 4 }}>
              <TabContenido icon={MoreIcon} label={moreLabel} active={isMoreActive} />
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes sheet-up {
          from { transform: translateY(100%); opacity: 0; }
          to   { transform: translateY(0);    opacity: 1; }
        }
      `}</style>
    </>
  )
}