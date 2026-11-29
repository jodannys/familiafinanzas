import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { MONEDAS } from '@/lib/monedas'
/**
 * Utilidad para combinar clases de Tailwind de forma segura
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

// ─── FORMATOS DE DATOS ──────────────────────────────────────────────────────

/**
 * Formatea un número como moneda (por defecto EUR)
 * Maneja null, undefined y NaN devolviendo 0,00 
 */
export function formatCurrency(amount, currency = 'EUR') {
  const num = parseFloat(amount)
  if (isNaN(num)) return '—'
  const moneda = MONEDAS.find(m => m.code === currency)
  return new Intl.NumberFormat(moneda?.locale || 'es-ES', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(num)
}

/**
 * Formatea un número como porcentaje con signo + o -
 */
export function formatPercent(value) {
  if (typeof value !== 'number') return '0.0%'
  return `${value >= 0 ? '+' : ''}${value.toFixed(1)}%`
}

/**
 * Devuelve el nombre corto del mes
 */
export function getMonthName(month) {
  // Los meses en JS suelen ser 0-11, pero si pasas 1-12 restamos 1
  const index = month > 0 ? month - 1 : 0
  const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
  return months[index]
}

// ─── GESTIÓN DE FECHAS (SIN DESFASES UTC) ───────────────────────────────────

/**
 * Retorna el mes y año actual (formato 1-12 para el mes)
 */
export function getCurrentMonth() {
  const now = new Date()
  return { month: now.getMonth() + 1, year: now.getFullYear() }
}

/**
 * Retorna el rango de fechas de un mes específico (YYYY-MM-DD)
 * Crucial para filtros de Supabase .gte() y .lte()
 */
export function getRangoMes(month, year) {
  const pad = (n) => String(n).padStart(2, '0')

  // Primer día del mes
  const inicio = `${year}-${pad(month)}-01`

  // Último día del mes (usando el día 0 del mes siguiente)
  const ultimoDia = new Date(year, month, 0).getDate()
  const fin = `${year}-${pad(month)}-${pad(ultimoDia)}`

  return { inicio, fin }
}

/**
 * Retorna la fecha de hoy en formato YYYY-MM-DD local
 * Evita el error de un día menos que da .toISOString()
 */
export function getFechaLocal() {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// ─── CÁLCULOS FINANCIEROS ───────────────────────────────────────────────────

/**
 * Calcula el interés compuesto con aportaciones mensuales
 */
export function calculateCompoundInterest({ principal, monthlyContribution, annualRate, years, compound = true }) {
  const p = parseFloat(principal) || 0
  const mc = parseFloat(monthlyContribution) || 0
  const r = (parseFloat(annualRate) || 0) / 100
  const y = Math.max(1, parseInt(years) || 10)

  let currentBalance = p
  let totalContributed = p
  let totalInterest = 0

  const history = [{ year: 0, balance: p, contributed: p, interest: 0 }]

  for (let i = 1; i <= y; i++) {
    const yearlyContribution = mc * 12
    let interestForYear = 0

    if (compound) {
      if (r === 0) {
        currentBalance += yearlyContribution
      } else {
        // Fórmula cerrada exacta para evitar acumulación de error flotante
        const rm = r / 12
        const balanceAtStart = currentBalance
        const factor = Math.pow(1 + rm, 12)
        const balanceFromPrincipal = currentBalance * factor
        const balanceFromContribs = mc * (factor - 1) / rm
        currentBalance = balanceFromPrincipal + balanceFromContribs
        interestForYear = currentBalance - balanceAtStart - yearlyContribution
        totalInterest += interestForYear
      }
    } else {
      const interestThisYear = (totalContributed + (yearlyContribution / 2)) * r
      totalInterest += interestThisYear
      currentBalance += yearlyContribution + interestThisYear
      interestForYear = interestThisYear
    }

    totalContributed += yearlyContribution

    history.push({
      year: i,
      balance: currentBalance,
      contributed: totalContributed,
      interest: interestForYear,
    })
  }

  return {
    finalBalance: currentBalance,
    totalContributed,
    totalInterest,
    history,
  }
}

/**
 * Alias de getFechaLocal — devuelve hoy en formato YYYY-MM-DD
 * Mantenido por retrocompatibilidad con módulos que usan este nombre
 */
export const fechaHoy = getFechaLocal

// ─── LETRAS / PRÓXIMO PAGO DE DEUDAS ───────────────────────────────────────
//
// El próximo pago se calcula según el CALENDARIO y los pagos registrados en
// cada mes (deuda_movimientos.mes/año), no sumando "pagadas" a la fecha del
// primer pago. Así, si no registraste meses anteriores (p. ej. antes de usar
// la app), no aparecen "-60 días": como mucho, la letra del mes en curso
// aparece vencida.

/** Préstamo sin plazo fijo: no genera letras mensuales. */
export function esDeudaLibre(d) {
  return (d?.tipo_deuda === 'prestamo' || d?.tipo_deuda === 'financiacion') && !d?.plazo_meses
}

/** ¿Hay un pago registrado que cubra el mes indicado? (mes 1-12) */
export function pagoEnMes(movs = [], mes, año) {
  return (movs || []).some(m => m.tipo === 'pago' && m.mes === mes && m.año === año)
}

function diaDePago(d) {
  if (d.dia_pago) return parseInt(d.dia_pago)
  if (d.fecha_primer_pago) return parseInt(d.fecha_primer_pago.split('-')[2])
  return null
}

/** Rango de meses (índice año*12+mes0) en que la deuda tiene letra. */
export function rangoLetras(d) {
  const dia = diaDePago(d)
  let start = -Infinity
  if (d.fecha_primer_pago) {
    const [y, m, dd] = d.fecha_primer_pago.split('-').map(Number)
    start = y * 12 + (m - 1)
    if (d.dia_corte && d.dia_pago) {
      // Tarjeta con corte: la compra entra en el extracto del próximo corte
      // y se paga en el siguiente día de pago tras ese corte.
      // Ej. corte 23 / pago 3: compra 20 nov → corte 23 nov → paga 3 dic; compra 25 nov → corte 23 dic → paga 3 ene
      const corte = parseInt(d.dia_corte), pago = parseInt(d.dia_pago)
      if (dd > corte) start += 1
      if (pago <= corte) start += 1
    } else if (d.dia_pago && dd > parseInt(d.dia_pago)) {
      // Si la fecha base es posterior al día de pago (p.ej. compra el 20, pago el 5) → empieza el mes siguiente
      start += 1
    }
  } else if (d.created_at) {
    const c = new Date(d.created_at)
    start = c.getFullYear() * 12 + c.getMonth()
  }
  const end = d.plazo_meses && Number.isFinite(start) ? start + d.plazo_meses - 1 : Infinity
  return { start, end, dia }
}

/** ¿La deuda tiene letra programada en ese mes? (mes0 = 0-11) */
export function tieneLetraEnMes(d, año, mes0) {
  if (!d || esDeudaLibre(d)) return false
  if (d.estado === 'pagada') return false
  if (!(d.cuota > 0)) return false
  const { start, end } = rangoLetras(d)
  const idx = año * 12 + mes0
  return idx >= start && idx <= end
}

/** Fecha (Date) de la letra en un mes dado, o null si no tiene día de pago. */
export function fechaLetraEnMes(d, año, mes0) {
  const dia = diaDePago(d)
  if (!dia) return null
  const lastDay = new Date(año, mes0 + 1, 0).getDate()
  return new Date(año, mes0, Math.min(dia, lastDay))
}

function fechaDia(año, mes0, dia) {
  const lastDay = new Date(año, mes0 + 1, 0).getDate()
  return new Date(año, mes0, Math.min(dia, lastDay))
}

/** Fecha de corte del extracto que se paga en `fechaPago` (o null si no hay corte). */
export function corteDeLetra(diaCorte, diaPago, fechaPago) {
  if (!diaCorte || !diaPago || !fechaPago) return null
  const c = parseInt(diaCorte), p = parseInt(diaPago)
  const mes0 = fechaPago.getMonth() - (p <= c ? 1 : 0)
  return fechaDia(fechaPago.getFullYear(), mes0, c)
}

/**
 * Extracto de una tarjeta con corte y pago.
 * Devuelve el extracto pendiente de pago (si hoy está entre corte y fecha límite)
 * o, si no, el extracto en curso (acumulando compras hasta el próximo corte).
 * @returns {{ inicio: Date, corte: Date, limite: Date, enVentana: boolean, diasLimite: number, diasCorte: number } | null}
 */
export function extractoTarjeta(diaCorte, diaPago, ref = new Date()) {
  const c = parseInt(diaCorte), p = parseInt(diaPago)
  if (!c || !p) return null
  const hoy = new Date(ref); hoy.setHours(0, 0, 0, 0)
  const limiteDe = (corte) => fechaDia(corte.getFullYear(), corte.getMonth() + (p <= c ? 1 : 0), p)
  const corteMes = (y, m0) => fechaDia(y, m0, c)
  let ultimoCorte = corteMes(hoy.getFullYear(), hoy.getMonth())
  if (hoy < ultimoCorte) ultimoCorte = corteMes(hoy.getFullYear(), hoy.getMonth() - 1)
  const dias = (f) => Math.round((f - hoy) / 86400000)

  let corte = ultimoCorte, enVentana = true
  if (hoy > limiteDe(ultimoCorte)) {
    corte = corteMes(ultimoCorte.getFullYear(), ultimoCorte.getMonth() + 1)
    enVentana = false
  }
  const prev = corteMes(corte.getFullYear(), corte.getMonth() - 1)
  const inicio = new Date(prev); inicio.setDate(inicio.getDate() + 1)
  const limite = limiteDe(corte)
  return { inicio, corte, limite, enVentana, diasLimite: dias(limite), diasCorte: dias(corte) }
}

/**
 * Próxima letra pendiente de una deuda.
 * `enVentana`: tarjeta con corte cuyo extracto ya está calculado (entre corte y fecha límite).
 * @returns {{ fecha: Date|null, dias: number|null, pagadaEsteMes: boolean, tocaEsteMes: boolean, corte: Date|null, enVentana: boolean } | null}
 */
export function proximaLetra(d, movs = [], ref = new Date()) {
  if (!d || esDeudaLibre(d) || d.estado === 'pagada') return null
  if (d.plazo_meses && (d.pagadas || 0) >= d.plazo_meses) return null
  const hoy = new Date(ref); hoy.setHours(0, 0, 0, 0)
  const cur = hoy.getFullYear() * 12 + hoy.getMonth()
  const { start, end } = rangoLetras(d)
  const tocaEsteMes = tieneLetraEnMes(d, hoy.getFullYear(), hoy.getMonth())
  const pagadaEsteMes = pagoEnMes(movs, hoy.getMonth() + 1, hoy.getFullYear())

  // Primer mes (desde el actual) sin pago registrado — los pagos adelantados lo empujan
  let idx = Math.max(cur, start)
  let guard = 0
  while (idx <= end && pagoEnMes(movs, (idx % 12) + 1, Math.floor(idx / 12)) && guard++ < 120) idx++
  if (idx > end) return { fecha: null, dias: null, pagadaEsteMes, tocaEsteMes, corte: null, enVentana: false }

  const fecha = fechaLetraEnMes(d, Math.floor(idx / 12), idx % 12)
  const dias = fecha ? Math.round((fecha - hoy) / 86400000) : null
  const corte = corteDeLetra(d.dia_corte, d.dia_pago, fecha)
  const enVentana = !!corte && hoy >= corte
  return { fecha, dias, pagadaEsteMes, tocaEsteMes, corte, enVentana }
}

/** ¿Es un abono previo (pagado antes de usar la app, sin gasto asociado)? */
export function esAbonoPrevio(m) {
  return m?.tipo === 'pago' && (!m.mes || /^abono previo/i.test(m.descripcion || ''))
}

/**
 * Meses (de la primera letra en adelante, saltando los ya pagados) que cubren
 * `n` cuotas pagadas antes de usar la app.
 * Si la deuda no tiene fecha de primer pago, se asumen los `n` meses anteriores al actual.
 * @returns {{ mes: number, año: number }[]}
 */
export function mesesAbonoPrevio(d, movs = [], n, ref = new Date()) {
  const out = []
  if (!n || n <= 0) return out
  const cur = ref.getFullYear() * 12 + ref.getMonth()
  const { start, end } = rangoLetras(d)
  let idx = d.fecha_primer_pago && Number.isFinite(start) ? start : cur - n
  let guard = 0
  while (out.length < n && idx <= end && guard++ < 240) {
    const mes = (idx % 12) + 1, año = Math.floor(idx / 12)
    if (!pagoEnMes(movs, mes, año)) out.push({ mes, año })
    idx++
  }
  return out
}

/**
 * Mes/año de la letra que cubre un pago hecho en `fechaStr` (YYYY-MM-DD).
 * - Tarjetas con corte: la letra pendiente más próxima (pagar el 29 nov cubre la letra del 3 dic).
 * - Resto: el mes de la fecha; si ya está pagado, es un pago adelantado → siguiente mes libre.
 */
export function mesQueCubrePago(d, movs = [], fechaStr) {
  const [fy, fm, fd] = (fechaStr || getFechaLocal()).split('-').map(Number)
  if (d?.dia_corte && d?.dia_pago) {
    const prox = proximaLetra(d, movs, new Date(fy, fm - 1, fd))
    if (prox?.fecha) return { mes: prox.fecha.getMonth() + 1, año: prox.fecha.getFullYear() }
  }
  let mes = fm, año = fy, guard = 0
  while (pagoEnMes(movs, mes, año) && guard++ < 60) { mes++; if (mes > 12) { mes = 1; año++ } }
  return { mes, año }
}

/**
 * Días hasta el próximo pago (negativo = letra de este mes vencida).
 * @param {Object} d - deuda
 * @param {Array} movs - deuda_movimientos de esa deuda (para saber qué meses están pagados)
 */
export function diasHastaPago(d, movs = []) {
  if (!d?.dia_pago && !d?.fecha_primer_pago) return null
  return proximaLetra(d, movs)?.dias ?? null
}

// ─── CONFIGURACIONES Y OTROS ────────────────────────────────────────────────

/**
 * Configuración visual de las categorías usando variables CSS del tema
 */
export const CATEGORY_CONFIG = {
  basicos: { label: 'Básicos', color: 'var(--accent-blue)', icon: 'Home' },
  deseo: { label: 'Estilo de vida', color: 'var(--accent-violet)', icon: 'Sparkles' },
  ahorro: { label: 'Ahorro / Metas', color: 'var(--accent-green)', icon: 'PiggyBank' },
  inversion: { label: 'Inversión', color: 'var(--accent-gold)', icon: 'TrendingUp' },
  deuda: { label: 'Deudas', color: 'var(--accent-rose)', icon: 'CreditCard' },
}

/**
 * Convierte un código de país (ES, PE) en su emoji de bandera
 */
export function getFlagEmoji(input) {
  if (!input) return ''
  const isLetters = /^[a-zA-Z]{2}$/.test(input)
  if (!isLetters) return input
  try {
    const codePoints = input.toUpperCase().split('').map(c => 127397 + c.charCodeAt())
    return String.fromCodePoint(...codePoints)
  } catch {
    return input
  }
}