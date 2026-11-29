// ─── Tarjetas: formas de pago y simulación de aplazamiento ──────────────────
//
// Cada tarjeta tiene su propia forma de pago (modalidad_pago):
//   'total'      → pagas el extracto completo: sin intereses
//   'cuota_fija' → pagas una cantidad fija cada mes (revolving)
//   'porcentaje' → pagas un % del saldo, con un mínimo en €
// Lo que no pagas se aplaza y genera intereses con el TIN del aplazado.

export const MODALIDADES = [
  { v: 'total', l: 'Pago total', desc: 'Pagas todo el extracto. Sin intereses.' },
  { v: 'cuota_fija', l: 'Cuota fija', desc: 'Pagas una cantidad fija al mes.' },
  { v: 'porcentaje', l: '% del saldo', desc: 'Pagas un porcentaje del saldo (con mínimo).' },
]

/** Cuánto se paga en un mes según la modalidad, para un saldo dado. */
export function pagoSegunModalidad(saldo, { modalidad, cuotaFija, porcentaje, minimo }) {
  if (saldo <= 0) return 0
  if (modalidad === 'cuota_fija') return Math.min(saldo, cuotaFija || 0)
  if (modalidad === 'porcentaje') {
    const pct = saldo * ((porcentaje || 0) / 100)
    return Math.min(saldo, Math.max(pct, minimo || 0))
  }
  return saldo
}

/**
 * Simula cómo se liquida un saldo si no lo pagas entero.
 * Cada mes: pagas según la modalidad, el resto se aplaza y suma interés (TIN anual / 12).
 * @returns {{ pagoMes, aplazado, interesProxMes, meses, totalIntereses, totalPagado, nunca, filas }}
 */
export function simularTarjeta({ saldo, modalidad, cuotaFija, porcentaje, minimo, tin }) {
  const r = (tin || 0) / 100 / 12
  const cfg = { modalidad, cuotaFija, porcentaje, minimo }
  let s = Math.max(0, saldo || 0)
  const pagoMes = pagoSegunModalidad(s, cfg)
  const aplazado = Math.max(0, s - pagoMes)
  const interesProxMes = aplazado * r

  let meses = 0, totalIntereses = 0, totalPagado = 0, nunca = false
  const filas = []
  while (s > 0.005 && meses < 600) {
    const pago = pagoSegunModalidad(s, cfg)
    if (pago <= 0) { nunca = true; break }
    const resto = s - pago
    const interes = resto * r
    // Si lo que pagas no cubre los intereses, la deuda no baja nunca
    if (resto > 0 && interes >= pago && meses > 0) { nunca = true; break }
    totalPagado += pago
    totalIntereses += interes
    s = resto + interes
    meses++
    if (filas.length < 24) filas.push({ mes: meses, pago, interes, saldo: Math.max(0, s) })
  }
  if (meses >= 600) nunca = true

  return { pagoMes, aplazado, interesProxMes, meses, totalIntereses, totalPagado, nunca, filas }
}
