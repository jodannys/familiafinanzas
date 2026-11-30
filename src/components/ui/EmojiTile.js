/**
 * Recuadro del emoji de una deuda, meta, inversión…: fondo suave y borde fino
 * del color del elemento. Sin colores fijos: si no hay color, usa el principal del tema.
 *
 * Tamaños: 'lg' (44 px, cabecera de tarjeta) · 'md' (36 px) · 'sm' (32 px, filas de listas)
 * Uso: <EmojiTile emoji="🏦" color={deuda.color} size="lg" />
 *      <EmojiTile color={t.color} size="lg"><CreditCard size={20} /></EmojiTile>  (icono en vez de emoji)
 */
const TAMAÑOS = {
  lg: { box: 44, radius: 16, font: 20 },
  md: { box: 36, radius: 12, font: 18 },
  sm: { box: 32, radius: 10, font: 16 },
}

export default function EmojiTile({ emoji, color, size = 'md', className = '', children }) {
  const t = TAMAÑOS[size] || TAMAÑOS.md
  const c = color || 'var(--accent-main)'
  return (
    <div
      className={`flex items-center justify-center flex-shrink-0 ${className}`}
      style={{
        width: t.box, height: t.box, borderRadius: t.radius, fontSize: t.font, color: c,
        background: `color-mix(in srgb, ${c} 14%, transparent)`,
        border: `1px solid color-mix(in srgb, ${c} 25%, transparent)`,
      }}>
      {children ?? <span className="leading-none">{emoji}</span>}
    </div>
  )
}
