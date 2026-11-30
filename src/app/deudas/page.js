'use client'
import { useState, useEffect, useMemo } from 'react'
import AppShell from '@/components/layout/AppShell'
import { Card, ProgressBar } from '@/components/ui/Card'
import Modal from '@/components/ui/Modal'
import ConfirmDialog, { useConfirm } from '@/components/ui/ConfirmDialog'
import {
  Plus, Loader2, Trash2, CreditCard, Landmark, HandCoins,
  ChevronDown, ChevronUp, ChevronLeft, ChevronRight, Pencil, MessageCircle,
  ArrowDownRight, ArrowUpRight, Calendar, Check, AlertCircle, Table2, GripVertical, ShoppingBag, Users, List
} from 'lucide-react'
import InfoTip from '@/components/ui/InfoTip'
import { fechaHoy, mesQueCubrePago, proximaLetra, letraCubierta, cuotaVigente, tieneLetraEnMes, fechaLetraEnMes, planLetras, esDeudaLibre, rangoLetras } from '@/lib/utils'
import { useFormatCurrency } from '@/lib/useFormatCurrency'
import { useQuien } from '@/lib/useQuien'
import { useTheme, getThemeColors } from '@/lib/themes'
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useDeudas, calcularCuotaFrances, esFrances, generarTablaAmortizacion, resumenLetras, calcularEstadisticas, capitalVivo, totalPrestamo } from './useDeudas'
import DatePicker from '@/components/temaCalendario/DatePicker'
import HistorialDeudas from './HistorialDeudas'
import EmojiTile from '@/components/ui/EmojiTile'

function SortableItem({ id, children }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id })
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : 'auto', position: 'relative' }} {...attributes}>
      {children(listeners, isDragging)}
    </div>
  )
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function urgenciaColor(dias) {
  if (dias === null) return null
  if (dias < 0) {
    const n = Math.abs(dias)
    return {
      bg: 'color-mix(in srgb, var(--accent-rose)  14%, transparent)',
      text: 'var(--accent-rose)',
      label: `Pago atrasado ${n} ${n === 1 ? 'día' : 'días'}`,
    }
  }
  if (dias === 0) return {
    bg: 'color-mix(in srgb, var(--accent-rose)  10%, transparent)',
    text: 'var(--accent-rose)',
    label: '¡Vence hoy!',
  }
  const d = dias === 1 ? 'día' : 'días'
  if (dias <= 3) return {
    bg: 'color-mix(in srgb, var(--accent-rose)  10%, transparent)',
    text: 'var(--accent-rose)',
    label: `¡Vence en ${dias} ${d}!`,
  }
  if (dias <= 7) return {
    bg: 'color-mix(in srgb, var(--accent-terra) 10%, transparent)',
    text: 'var(--accent-terra)',
    label: `Vence en ${dias} ${d}`,
  }
  return {
    bg: 'color-mix(in srgb, var(--accent-green) 10%, transparent)',
    text: 'var(--accent-green)',
    label: `Faltan ${dias} ${d}`,
  }
}

// Etiquetas de cada tipo (las deudas antiguas de "Financiación" y "Cuota" se siguen mostrando)
const TIPO_CONFIG = {
  tarjeta: { label: 'Tarjeta', icon: CreditCard, color: 'var(--accent-violet)' },
  financiacion: { label: 'A plazos', icon: ShoppingBag, color: 'var(--accent-blue)' },
  prestamo: { label: 'Préstamo', icon: Landmark, color: 'var(--accent-rose)' },
  cuota: { label: 'Pago fijo', icon: Calendar, color: 'var(--accent-terra)' },
}
// Lo que se elige al crear una deuda nueva: solo 3 opciones
const OPCIONES_NUEVA = [
  { key: 'tarjeta', label: 'Compra con tarjeta', desc: 'La pagas en cuotas con la tarjeta de crédito', icon: CreditCard, color: 'var(--accent-violet)' },
  { key: 'debo', label: 'Préstamo o compra a plazos', desc: 'Banco, coche, Klarna, un amigo que te prestó…', icon: Landmark, color: 'var(--accent-rose)' },
  { key: 'medeben', label: 'Le presté dinero a alguien', desc: 'Dinero que te tienen que devolver', icon: HandCoins, color: 'var(--accent-green)' },
]
// Botón principal de la tarjeta: color principal del tema (nunca negro fijo)
const BTN_PRINCIPAL = {
  background: 'color-mix(in srgb, var(--accent-main) 14%, transparent)',
  color: 'var(--accent-main)',
  border: '1px solid color-mix(in srgb, var(--accent-main) 30%, transparent)',
}
// Clases escritas completas para que Tailwind las genere
const GRID_PC = { 1: 'md:grid-cols-1', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-4' }
const SPAN_MOVIL = { 1: 'col-span-1', 2: 'col-span-2' }
const SPAN_PC = { 1: 'md:col-span-1', 2: 'md:col-span-2', 3: 'md:col-span-3', 4: 'md:col-span-4' }

// Trozos de la barra de cuotas (solo colores del tema)
const SEGMENTO = {
  pagada: { color: 'var(--accent-green)', texto: 'pagada' },
  proxima: { color: 'var(--accent-gold)', texto: 'la próxima' },
  atrasada: { color: 'var(--accent-rose)', texto: 'atrasada' },
  pendiente: { color: 'var(--progress-track)', texto: 'por pagar' },
}
const esTipoPrestamo = (t) => t === 'prestamo' || t === 'financiacion'
const CATEGORIA_LABEL = { basicos: 'Básicos', deseo: 'Estilo de vida' }

/** Botón de acción con icono y texto (antes solo icono, no se entendía) */
function AccionBtn({ onClick, bg, color, icon: Icon, children, disabled, activo }) {
  return (
    <button type="button" disabled={disabled}
      onClick={e => { e.stopPropagation(); onClick() }}
      className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl text-[12px] font-semibold leading-none transition-all active:scale-95 disabled:opacity-40"
      style={{ background: bg, color, outline: activo ? `1.5px solid ${color}` : 'none' }}>
      {Icon && <Icon size={13} strokeWidth={2.5} />}
      {children}
    </button>
  )
}

/** Porcentaje en formato español con 2 decimales como máximo: 262.7999… → "262,8" */
const formatoPct = (n) => (Number(n) || 0).toLocaleString('es-ES', { maximumFractionDigits: 2 })

/** Etiqueta de campo con icono ⓘ opcional */
function Etiqueta({ children, info, className = '' }) {
  return (
    <label className={`ff-label flex items-center gap-0.5 ${className}`}>
      <span>{children}</span>
      {info && <InfoTip size={11}>{info}</InfoTip>}
    </label>
  )
}

/** Sección plegable "Más opciones" para lo que casi nadie necesita */
function MasOpciones({ children }) {
  const [abierto, setAbierto] = useState(false)
  return (
    <div className="rounded-2xl" style={{ border: '1px solid var(--border-glass)' }}>
      <button type="button" onClick={() => setAbierto(a => !a)}
        className="w-full flex items-center justify-between px-3 py-2.5 text-[12px] font-semibold"
        style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}>
        Más opciones (nota, WhatsApp, color…)
        {abierto ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      {abierto && <div className="px-3 pb-3 space-y-4">{children}</div>}
    </div>
  )
}

/**
 * "¿Ya habías pagado algo?": se piden las cuotas pagadas y la app calcula el importe.
 * Si el importe fue otro, se puede escribir. Sin cuotas fijas, solo se pide el importe.
 */
function YaPagado({ form, setForm, cuota, total, conCuotas, formatCurrency }) {
  const n = parseInt(form.cuotas_previas) || 0
  // Casilla "Ya he abonado algo": los campos solo aparecen al marcarla
  const [marcado, setMarcado] = useState(!!(form.abono_previo || form.cuotas_previas))
  const [otroImporte, setOtroImporte] = useState(!!form.abono_previo)
  const calculado = conCuotas && n > 0 ? cuota * n : 0
  const abono = parseFloat(String(form.abono_previo || '').replace(',', '.')) || calculado
  function cambiar(v) {
    setMarcado(v)
    // Al desmarcar se borra lo escrito, para no guardar un abono por error
    if (!v) { setOtroImporte(false); setForm(p => ({ ...p, abono_previo: '', cuotas_previas: '' })) }
  }
  return (
    <div className="rounded-2xl" style={{
      background: marcado ? 'var(--bg-secondary)' : 'transparent',
      border: `1px ${marcado ? 'solid' : 'dashed'} var(--border-glass)`,
    }}>
      <label className="flex items-center gap-3 px-3.5 h-12 cursor-pointer select-none">
        <input type="checkbox" checked={marcado} onChange={e => cambiar(e.target.checked)}
          className="w-[18px] h-[18px] flex-shrink-0" style={{ accentColor: 'var(--accent-main)' }} />
        <span className="flex items-center text-[13px] font-semibold leading-normal" style={{ color: 'var(--text-primary)' }}>
          Ya he abonado algo
          <InfoTip>Si ya pagaste parte de esta deuda antes de apuntarla, márcalo. Se descuenta de lo que debes, pero no cuenta como gasto de este mes (ese dinero ya salió antes).</InfoTip>
        </span>
      </label>
      {marcado && (
        <div className="px-3.5 pb-3.5 space-y-2">
          {conCuotas && (
            <div>
              <Etiqueta>¿Cuántas cuotas ya pagaste?</Etiqueta>
              <input className="ff-input" type="number" min="0" placeholder="0" autoFocus
                value={form.cuotas_previas || ''} onChange={e => setForm(p => ({ ...p, cuotas_previas: e.target.value }))} />
            </div>
          )}
          {(!conCuotas || otroImporte) ? (
            <div>
              <Etiqueta>{conCuotas ? 'Importe que pagaste en total' : '¿Cuánto pagaste ya?'}</Etiqueta>
              <input className="ff-input" type="number" step="0.01" min="0" placeholder={calculado ? calculado.toFixed(2) : '0.00'}
                autoFocus={!conCuotas}
                value={form.abono_previo || ''} onChange={e => setForm(p => ({ ...p, abono_previo: e.target.value }))} />
            </div>
          ) : n > 0 && (
            <button type="button" onClick={() => setOtroImporte(true)}
              className="text-[12px] font-semibold" style={{ color: 'var(--accent-main)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
              ¿Pagaste otro importe? Escríbelo
            </button>
          )}
          {abono > 0 && total > 0 && (
            <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
              Ya pagado <b>{formatCurrency(Math.min(abono, total))}</b> · te quedará <b style={{ color: 'var(--accent-rose)' }}>{formatCurrency(Math.max(0, total - abono))}</b>
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function ColorPicker({ value, onChange, colors }) {
  return (
    <div>
      <label className="ff-label">Color</label>
      <div className="flex gap-2 mt-1 flex-wrap">
        {colors.map(hex => (
          <button key={hex} type="button"
            onClick={() => onChange(hex)}
            className="w-8 h-8 rounded-full transition-all"
            style={{
              backgroundColor: hex,
              outline: value === hex ? '3px solid var(--text-secondary)' : 'none',
              outlineOffset: 2,
              opacity: value === hex ? 1 : 0.5,
              transform: value === hex ? 'scale(1.15)' : 'scale(1)',
            }} />
        ))}
      </div>
    </div>
  )
}

function TipoDeudorToggle({ value, onChange }) {
  return (
    <div>
      <label className="ff-label mb-2 block">¿Quién debe a quién?</label>
      <div className="grid grid-cols-2 gap-2">
        {[
          { v: 'debo', l: '💸 Yo debo', desc: 'Yo tengo que pagar' },
          { v: 'medeben', l: '🤝 Me deben', desc: 'Me tienen que pagar a mí' },
        ].map(c => (
          <button type="button" key={c.v} onClick={() => onChange(c.v)}
            className="py-2.5 px-3 rounded-xl text-[11px] font-semibold uppercase transition-all text-left"
            style={{
              background: value === c.v
                ? (c.v === 'debo'
                  ? 'color-mix(in srgb, var(--accent-rose) 12%, transparent)'
                  : 'color-mix(in srgb, var(--accent-green) 12%, transparent)')
                : 'var(--bg-secondary)',
              color: value === c.v
                ? (c.v === 'debo' ? 'var(--accent-rose)' : 'var(--accent-green)')
                : 'var(--text-muted)',
              border: `1px solid ${value === c.v
                ? (c.v === 'debo'
                  ? 'color-mix(in srgb, var(--accent-rose) 30%, transparent)'
                  : 'color-mix(in srgb, var(--accent-green) 30%, transparent)')
                : 'var(--border-glass)'}`,
            }}>
            <div>{c.l}</div>
            <div className="text-[10px] normal-case font-normal mt-0.5 opacity-70">{c.desc}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function DeudasPage() {
  const formatCurrency = useFormatCurrency()
  const { theme } = useTheme()
  const themeColors = getThemeColors(theme)

  const defaultColor = () => themeColors[0] || 'var(--accent-green)'

  const makeFormTarjeta = () => ({ tipo_deuda: 'tarjeta', tipo: 'debo', emoji: '💳', nombre: '', descripcion: '', categoria: 'deseo', tarjeta_id: '', limite: '', monto_compra: '', num_cuotas: '', fecha_operacion: fechaHoy(), dia_pago: '', dia_corte: '', color: defaultColor(), telefono: '', abono_previo: '', cuotas_previas: '', quien: '' })
  const makeFormPrestamo = () => ({ tipo_deuda: 'prestamo', tipo: 'debo', emoji: '🏦', nombre: '', descripcion: '', categoria: 'basicos', capital: '', tasa_interes: '', tiene_interes: false, periodo_tasa: 'anual', cuota_contrato: '', plazo_meses: '', plazo_libre: false, fecha_primer_pago: '', dia_pago: '', color: defaultColor(), telefono: '', abono_previo: '', cuotas_previas: '', quien: '' })
  const makeFormCuota = () => ({ tipo_deuda: 'cuota', tipo: 'debo', emoji: '📅', nombre: '', descripcion: '', categoria: 'deseo', monto: '', num_cuotas: '', fecha_primer_pago: '', dia_pago: '', color: defaultColor(), telefono: '', abono_previo: '', cuotas_previas: '', quien: '' })

  const {
    deudas, movimientos, misTarjetas,
    loading, saving, error, setError,
    cargar, guardarDeuda, marcarPagada,
    agregarMovimiento, editarMovimiento, eliminarMovimiento, eliminarDeuda,
    reordenarDeudas,
  } = useDeudas()

  const [expandido, setExpandido] = useState(null)
  const [tablaVisible, setTablaVisible] = useState(null)
  const [cardActiva, setCardActiva] = useState(null)

  const [modalDeuda, setModalDeuda] = useState(false)
  const [editandoId, setEditandoId] = useState(null)
  const [tipoSeleccionado, setTipoSeleccionado] = useState('tarjeta')
  const [formTarjeta, setFormTarjeta] = useState(makeFormTarjeta)
  const [formPrestamo, setFormPrestamo] = useState(makeFormPrestamo)
  const [formCuota, setFormCuota] = useState(makeFormCuota)

  const { confirmProps, showConfirm } = useConfirm()
  const { opcionesQuien, defaultQuien } = useQuien()
  const hayVariosMiembros = opcionesQuien.length > 1
  const [filtroQuien, setFiltroQuien] = useState('todos')

  const [calView, setCalView] = useState(() => { const d = new Date(); return { month: d.getMonth(), year: d.getFullYear() } })
  const [selectedDay, setSelectedDay] = useState(null)
  const [vista, setVista] = useState('activas') // 'activas' | 'historial'

  const [modalMov, setModalMov] = useState(null)
  const [editandoMov, setEditandoMov] = useState(null)
  const [formMov, setFormMov] = useState({ tipo: 'cargo', descripcion: '', monto: '', fecha: fechaHoy() })

  const { mes, año, hoyDia: hoyDiaActual } = useMemo(() => {
    const now = new Date()
    return {
      mes: now.getMonth() + 1,
      año: now.getFullYear(),
      hoyDia: now.getDate(),
    }
  }, [])

  useEffect(() => {
    if (!themeColors.length) return
    const c = themeColors[0]
    setFormTarjeta(p => ({ ...p, color: themeColors.includes(p.color) ? p.color : c }))
    setFormPrestamo(p => ({ ...p, color: themeColors.includes(p.color) ? p.color : c }))
    setFormCuota(p => ({ ...p, color: themeColors.includes(p.color) ? p.color : c }))
  }, [theme]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Helper: convierte tasa al valor anual que usa calcularCuota ──────────
  // calcularCuota siempre espera tasa anual; si el usuario ingresa mensual,
  // convertimos: tasaAnual = tasaMensual * 12
  function tasaAnualEfectiva(tasa, periodo) {
    const t = parseFloat(tasa) || 0
    // Redondeo: 21,9 × 12 daba 262,7999999… al guardar
    return periodo === 'mensual' ? parseFloat((t * 12).toFixed(4)) : t
  }

  // Estimación para la vista previa del abono previo: { cuota, total } según el tipo de deuda
  function estimarDeudaForm(tipo) {
    const num = v => parseFloat(String(v ?? '').replace(',', '.')) || 0
    if (tipo === 'tarjeta') {
      const total = num(formTarjeta.monto_compra), n = parseInt(formTarjeta.num_cuotas) || 1
      return { cuota: total / n, total }
    }
    if (esTipoPrestamo(tipo)) {
      const capital = num(formPrestamo.capital), n = formPrestamo.plazo_libre ? 0 : (parseInt(formPrestamo.plazo_meses) || 0)
      const tasa = formPrestamo.tiene_interes ? tasaAnualEfectiva(formPrestamo.tasa_interes, formPrestamo.periodo_tasa) : 0
      const cuota = num(formPrestamo.cuota_contrato) || (n ? calcularCuotaFrances(capital, tasa, n) : 0)
      return { cuota, total: n ? totalPrestamo(capital, cuota, n, tasa) : capital }
    }
    const letra = num(formCuota.monto), n = parseInt(formCuota.num_cuotas) || 0
    return { cuota: letra, total: n ? letra * n : letra }
  }

  /** Bloque "¿Ya habías pagado algo?" para el formulario de cada tipo */
  function bloqueYaPagado(tipo, form, setForm) {
    const { cuota, total } = estimarDeudaForm(tipo)
    const conCuotas = tipo === 'tarjeta' || (esTipoPrestamo(tipo) ? !formPrestamo.plazo_libre : !!parseInt(formCuota.num_cuotas))
    return <YaPagado form={form} setForm={setForm} cuota={cuota} total={total} conCuotas={conCuotas} formatCurrency={formatCurrency} />
  }

  // Las 3 opciones al crear: tarjeta · lo que yo debo · lo que me deben
  const opcionActual = tipoSeleccionado === 'tarjeta' ? 'tarjeta'
    : esTipoPrestamo(tipoSeleccionado) ? (formPrestamo.tipo === 'medeben' ? 'medeben' : 'debo') : null
  function elegirOpcion(key) {
    if (key === 'tarjeta') { setTipoSeleccionado('tarjeta'); return }
    setTipoSeleccionado('prestamo')
    setFormPrestamo(p => ({
      ...p, tipo: key,
      emoji: ['🏦', '🤝'].includes(p.emoji) ? (key === 'medeben' ? '🤝' : '🏦') : p.emoji,
    }))
  }

  function abrirNueva() {
    setEditandoId(null)
    setTipoSeleccionado('tarjeta')
    setFormTarjeta(makeFormTarjeta())
    setFormPrestamo(makeFormPrestamo())
    setFormCuota(makeFormCuota())
    setModalDeuda(true)
  }

  function abrirEdicion(d) {
    setEditandoId(d.id)
    setTipoSeleccionado(TIPO_CONFIG[d.tipo_deuda] ? d.tipo_deuda : 'tarjeta')
    const c = d.color || defaultColor()
    const tipoDeudor = d.tipo || 'debo'
    if (d.tipo_deuda === 'tarjeta') {
      setFormTarjeta({
        tipo_deuda: 'tarjeta', tipo: tipoDeudor, emoji: d.emoji || '💳', nombre: d.nombre || '', quien: d.quien || '',
        descripcion: d.descripcion || '',
        categoria: d.categoria || 'deseo', tarjeta_id: d.perfil_tarjeta_id || '',
        limite: d.limite?.toString() || '', monto_compra: d.capital?.toString() || '',
        num_cuotas: d.plazo_meses?.toString() || '',
        dia_pago: d.dia_pago?.toString() || '',
        dia_corte: d.dia_corte?.toString() || '',
        fecha_operacion: d.fecha_primer_pago || fechaHoy(), color: c, telefono: d.telefono || '',
      })
    } else if (esTipoPrestamo(d.tipo_deuda)) {
      const tasaGuardada = d.tasa_interes || d.tasa || 0
      // Si la cuota guardada no coincide con la calculada, es la cuota del contrato
      const cuotaCalc = d.plazo_meses ? calcularCuotaFrances(d.capital || 0, tasaGuardada, d.plazo_meses) : 0
      const cuotaContrato = esFrances(d) && d.cuota && Math.abs(d.cuota - cuotaCalc) > 0.01 ? d.cuota.toString() : ''
      setFormPrestamo({
        tipo_deuda: d.tipo_deuda, tipo: tipoDeudor, emoji: d.emoji || '🏦', nombre: d.nombre || '', quien: d.quien || '',
        descripcion: d.descripcion || '',
        categoria: d.categoria || 'basicos', capital: d.capital?.toString() || '',
        tasa_interes: String(parseFloat(Number(tasaGuardada).toFixed(4))),
        tiene_interes: tasaGuardada > 0,
        // Al editar asumimos que la tasa guardada es anual (como siempre se guardó)
        periodo_tasa: 'anual',
        cuota_contrato: cuotaContrato,
        plazo_meses: d.plazo_meses?.toString() || '', plazo_libre: !d.plazo_meses,
        fecha_primer_pago: d.fecha_primer_pago || '', dia_pago: d.dia_pago?.toString() || '',
        color: c, telefono: d.telefono || '',
      })
    } else {
      setFormCuota({
        tipo_deuda: 'cuota', tipo: tipoDeudor, emoji: d.emoji || '📅', nombre: d.nombre || '', quien: d.quien || '',
        descripcion: d.descripcion || '',
        categoria: d.categoria || 'deseo', monto: d.cuota?.toString() || '',
        num_cuotas: d.plazo_meses ? d.plazo_meses.toString() : '',
        fecha_primer_pago: d.fecha_primer_pago || '',
        dia_pago: d.dia_pago?.toString() || '', color: c, telefono: d.telefono || '',
      })
    }
    setModalDeuda(true)
  }

  function handleSeleccionarTarjetaPerfil(id) {
    const t = misTarjetas.find(x => x.id === id)
    if (!t) return
    setFormTarjeta(prev => ({
      ...prev, tarjeta_id: t.id, limite: t.limite_credito?.toString() || '',
      color: themeColors.includes(t.color) ? t.color : (themeColors[0] || t.color),
      dia_pago: t.dia_pago?.toString() || prev.dia_pago || '',
      dia_corte: t.dia_corte?.toString() || prev.dia_corte || '',
      // La compra queda a nombre del titular de la tarjeta
      quien: t.quien || prev.quien,
    }))
  }

  async function handleSaveDeuda(e) {
    e.preventDefault()
    const conQuien = f => ({ ...f, quien: f.quien || (hayVariosMiembros ? defaultQuien : '') })
    // Antes de guardar, convertimos la tasa al valor anual que espera el hook
    const formPrestamoNormalizado = {
      ...conQuien(formPrestamo),
      tasa_interes: formPrestamo.tiene_interes
        ? tasaAnualEfectiva(formPrestamo.tasa_interes, formPrestamo.periodo_tasa).toString()
        : '0',
    }
    const resultado = await guardarDeuda({
      editandoId, tipoSeleccionado, formTarjeta: conQuien(formTarjeta),
      formPrestamo: formPrestamoNormalizado,
      formCuota: conQuien(formCuota),
    })
    if (resultado) {
      setModalDeuda(false)
      setEditandoId(null)
    }
  }

  /** Abre la ventana de "+ Pago" / "+ Cobro" con la cuota actual ya puesta */
  function abrirPago(d, movsD, esMeDeben) {
    setModalMov(d.id)
    setFormMov({
      tipo: 'pago', descripcion: esMeDeben ? `Cobro ${d.nombre}` : `Pago ${d.nombre}`,
      monto: String(Math.min(cuotaVigente(d, movsD) || d.pendiente || 0, d.pendiente || Infinity) || ''),
      fecha: fechaHoy(),
    })
  }

  // Antes de pagar se confirma el importe (antes se registraba sin preguntar)
  function handleMarcarPagada(deuda) {
    const movsD = movimientos[deuda.id] || []
    const monto = Math.min(cuotaVigente(deuda, movsD) || deuda.pendiente || 0, deuda.pendiente || Infinity)
    const cobro = deuda.tipo === 'medeben'
    showConfirm(
      `¿${cobro ? 'Te pagaron' : 'Pagaste'} ${formatCurrency(monto)} de «${deuda.nombre}» este mes? Si fue otro importe, usa «${cobro ? '+ Cobro' : '+ Pago'}».`,
      () => marcarPagada(deuda),
      { labelConfirm: cobro ? 'Sí, cobrado' : 'Sí, pagado', variant: 'ok' })
  }

  async function handleAddMov(e) {
    e.preventDefault()
    if (!modalMov) return
    const ok = await agregarMovimiento({ deudaId: modalMov, formMov })
    if (ok) {
      setModalMov(null)
      setFormMov({ tipo: 'cargo', descripcion: '', monto: '', fecha: fechaHoy() })
    }
  }

  async function handleEditMov(e) {
    e.preventDefault()
    if (!editandoMov) return
    const ok = await editarMovimiento({ editandoMov, formMov })
    if (ok) {
      setEditandoMov(null)
      setFormMov({ tipo: 'cargo', descripcion: '', monto: '', fecha: fechaHoy() })
    }
  }

  function handleDeleteMov(mov) {
    eliminarMovimiento(mov, showConfirm)
  }

  function handleDeleteDeuda(id) {
    eliminarDeuda(id, { cardActiva, setCardActiva, expandido, setExpandido, tablaVisible, setTablaVisible, showConfirm })
  }

  // Filtro por responsable (las deudas sin responsable cuentan como "Ambos")
  const deudasFiltradas = filtroQuien === 'todos' ? deudas : deudas.filter(d => (d.quien || 'Ambos') === filtroQuien)
  // Los totales de arriba son SIEMPRE los de hoy (antes cambiaban al mover el calendario y confundían)
  const {
    activas, totalDebo, totalMeDeben, cuotasMes, pagadoMes, pendienteMes,
    cobradoMes, porCobrarMes, vencenProximo,
  } = calcularEstadisticas(deudasFiltradas, movimientos)
  const numSaldadas = deudasFiltradas.length - activas.length
  // Resumen del mes que estás mirando en el calendario
  const calStats = calcularEstadisticas(deudasFiltradas, movimientos, { mes: calView.month + 1, año: calView.year })
  const calEsMesActual = calStats.esMesActual

  // ─── CALENDARIO ───────────────────────────────────────────────────────────

  const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']
  const DIAS_SEMANA = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

  function prevMes() {
    setCalView(p => p.month === 0 ? { month: 11, year: p.year - 1 } : { month: p.month - 1, year: p.year })
    setSelectedDay(null)
  }
  function nextMes() {
    setCalView(p => p.month === 11 ? { month: 0, year: p.year + 1 } : { month: p.month + 1, year: p.year })
    setSelectedDay(null)
  }

  const firstDayOfMonth = new Date(calView.year, calView.month, 1).getDay()
  const startPad = firstDayOfMonth === 0 ? 6 : firstDayOfMonth - 1
  const daysInMonth = new Date(calView.year, calView.month + 1, 0).getDate()
  const calCells = [...Array(startPad).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)]

  // Pagos del mes en el calendario: mismas reglas que la tarjeta de la deuda, Inicio y Agenda
  // (antes tenía su propio cálculo y a veces se contradecían)
  const deudaByDay = {}
  const idxCal = calView.year * 12 + calView.month
  activas.forEach(d => {
    const movsD = movimientos[d.id] || []
    let tiene
    if (esDeudaLibre(d)) {
      // Sin plazo fijo: solo si tiene día de pago, y desde que existe la deuda
      tiene = !!parseInt(d.dia_pago) && idxCal >= rangoLetras(d).start
    } else {
      tiene = tieneLetraEnMes(d, calView.year, calView.month)
    }
    if (!tiene) return
    // El día 29/30/31 se pasa al último día en los meses más cortos (antes desaparecía)
    const fecha = fechaLetraEnMes(d, calView.year, calView.month)
    if (!fecha) return
    const dia = fecha.getDate()

    const pagosMes = movsD.filter(m => m.tipo === 'pago' && m.mes === calView.month + 1 && m.año === calView.year)
    const pagada = esDeudaLibre(d) ? pagosMes.length > 0 : letraCubierta(d, movsD, calView.month + 1, calView.year)
    // Importe: lo pagado si ya está pagada; si no, la cuota actual (recalculada si pagaste de más)
    const plan = planLetras(d, movsD)
    const pagadoK = plan.pagos[idxCal] ?? plan.abono[idxCal]
    const cuota = cuotaVigente(d, movsD)
    const importe = pagada && pagadoK != null
      ? pagadoK
      : Math.min(cuota || d.pendiente || 0, d.pendiente || cuota || 0)

    if (!deudaByDay[dia]) deudaByDay[dia] = []
    deudaByDay[dia].push({ ...d, pagada, importe })
  })
  const numPagosCal = Object.values(deudaByDay).reduce((n, l) => n + l.length, 0)

  const esHoy = (day) => day === hoyDiaActual && calView.month === (mes - 1) && calView.year === año

  // ─── DRAG & DROP ─────────────────────────────────────────────────────────

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }))

  async function handleDragEnd(event) {
    await reordenarDeudas(event)
  }

  // ─── RENDER ───────────────────────────────────────────────────────────────

  return (
    <AppShell>
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-6 animate-enter">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-widest font-semibold mb-0.5" style={{ color: 'var(--text-muted)' }}>Módulo</p>
          <h1 className="text-xl tracking-tight" style={{ color: 'var(--text-primary)' }}>Mis Deudas</h1>
        </div>
        <button onClick={abrirNueva} className="ff-btn-primary flex items-center gap-2 flex-shrink-0">
          <Plus size={16} strokeWidth={3} />
          <span className="hidden sm:inline text-sm font-semibold">Nueva deuda</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2"
          style={{
            background: 'color-mix(in srgb, var(--accent-rose) 10%, transparent)',
            border: '1px solid color-mix(in srgb, var(--accent-rose) 25%, transparent)',
            color: 'var(--accent-rose)',
          }}>
          <AlertCircle size={14} />{error}
        </div>
      )}

      {/* ── Filtro por responsable ── */}
      {hayVariosMiembros && deudas.length > 0 && (
        <div className="flex items-center gap-1.5 mb-3 overflow-x-auto custom-scroll">
          <Users size={12} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
          {[{ id: 'todos', label: 'Todos' }, ...opcionesQuien].map(o => (
            <button key={o.id} type="button" onClick={() => setFiltroQuien(o.id)}
              className="inline-flex items-center h-8 px-3 rounded-full text-[12px] font-semibold leading-none flex-shrink-0 transition-all"
              style={{
                // Seleccionado con el color principal del tema (antes negro)
                background: filtroQuien === o.id ? 'color-mix(in srgb, var(--accent-main) 14%, transparent)' : 'var(--bg-secondary)',
                color: filtroQuien === o.id ? 'var(--accent-main)' : 'var(--text-muted)',
                border: `1px solid ${filtroQuien === o.id ? 'color-mix(in srgb, var(--accent-main) 35%, transparent)' : 'var(--border-glass)'}`,
              }}>
              {o.label}
            </button>
          ))}
        </div>
      )}

      {/* Totales de HOY (no cambian al mover el calendario) */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <div className="glass-card p-3 animate-enter">
          <p className="text-[11px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>💸 Lo que debo</p>
          <p className="text-sm font-semibold" style={{ color: 'var(--accent-rose)' }}>{formatCurrency(totalDebo)}</p>
        </div>
        <div className="glass-card p-3 animate-enter" style={{ animationDelay: '0.05s' }}>
          <p className="text-[11px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>🤝 Me deben</p>
          <p className="text-sm font-semibold" style={{ color: 'var(--accent-green)' }}>{formatCurrency(totalMeDeben)}</p>
          {(porCobrarMes > 0 || cobradoMes > 0) && (
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {porCobrarMes > 0
                ? <>Este mes por cobrar <span style={{ color: 'var(--accent-green)', fontWeight: 600 }}>{formatCurrency(porCobrarMes)}</span></>
                : <>Este mes cobrado {formatCurrency(cobradoMes)} ✓</>}
            </p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mb-6">
        <div className="glass-card p-3 animate-enter" style={{ animationDelay: '0.1s' }}>
          <p className="text-[11px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>
            A pagar este mes
          </p>
          <p className="text-sm font-semibold" style={{ color: 'var(--accent-terra)' }}>{formatCurrency(cuotasMes)}</p>
          {cuotasMes > 0 && (
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {pendienteMes > 0
                ? <>Falta <span style={{ color: 'var(--accent-rose)', fontWeight: 600 }}>{formatCurrency(pendienteMes)}</span>{pagadoMes > 0 ? <> · pagado {formatCurrency(pagadoMes)}</> : null}</>
                : <span style={{ color: 'var(--accent-green)', fontWeight: 600 }}>✓ Todo pagado</span>}
            </p>
          )}
        </div>
        <div className="glass-card p-3 animate-enter" style={{ animationDelay: '0.15s' }}>
          <p className="text-[11px] uppercase tracking-wider font-semibold mb-1" style={{ color: 'var(--text-muted)' }}>Pagos en 7 días</p>
          <p className="text-sm font-semibold" style={{ color: vencenProximo > 0 ? 'var(--accent-rose)' : 'var(--accent-green)' }}>
            {vencenProximo > 0 ? `${vencenProximo} deuda${vencenProximo > 1 ? 's' : ''}` : 'Al día ✓'}
          </p>
        </div>
      </div>

      {/* ── PESTAÑAS: Activas / Historial ── */}
      {!loading && deudas.length > 0 && (
        <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl mb-4" style={{ background: 'var(--bg-secondary)' }}>
          {[{ v: 'activas', l: `Activas (${activas.length})` }, { v: 'historial', l: `Historial${numSaldadas ? ` · ${numSaldadas} saldada${numSaldadas > 1 ? 's' : ''}` : ''}` }].map(t => (
            <button key={t.v} type="button" onClick={() => setVista(t.v)}
              className="py-2.5 rounded-xl text-[11px] font-semibold transition-all"
              style={{
                background: vista === t.v ? 'var(--bg-card)' : 'transparent',
                color: vista === t.v ? 'var(--text-primary)' : 'var(--text-muted)',
                boxShadow: vista === t.v ? 'var(--shadow-sm)' : 'none',
              }}>
              {t.l}
            </button>
          ))}
        </div>
      )}

      {/* ── CALENDARIO ── */}
      {!loading && vista === 'activas' && activas.length > 0 && (
        <div className="glass-card mb-6 animate-enter" style={{ padding: '16px' }}>
          <div className="flex items-center justify-between mb-4">
            <button onClick={prevMes} className="w-8 h-8 rounded-xl flex items-center justify-center transition-all"
              style={{ background: 'var(--bg-secondary)', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
              <ChevronLeft size={14} />
            </button>
            <div className="text-center">
              <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{MESES[calView.month]} {calView.year}</p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {numPagosCal} pago{numPagosCal !== 1 ? 's' : ''}
                {calStats.pendienteMes > 0
                  ? <> · {calStats.esFuturo ? 'a pagar' : 'falta'} <span style={{ color: 'var(--accent-rose)', fontWeight: 600 }}>{formatCurrency(calStats.pendienteMes)}</span></>
                  : calStats.cuotasMes > 0 ? <> · <span style={{ color: 'var(--accent-green)', fontWeight: 600 }}>todo pagado ✓</span></> : null}
              </p>
              {!calEsMesActual && (
                <button type="button"
                  onClick={() => { const n = new Date(); setCalView({ month: n.getMonth(), year: n.getFullYear() }); setSelectedDay(null) }}
                  className="text-[11px] font-semibold mt-0.5" style={{ color: 'var(--accent-main)', background: 'none', border: 'none', cursor: 'pointer' }}>
                  Volver a hoy
                </button>
              )}
            </div>
            <button onClick={nextMes} className="w-8 h-8 rounded-xl flex items-center justify-center transition-all"
              style={{ background: 'var(--bg-secondary)', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
              <ChevronRight size={14} />
            </button>
          </div>

          <div className="grid grid-cols-7 mb-1">
            {DIAS_SEMANA.map(d => (
              <p key={d} className="text-center text-[11px] font-semibold py-0.5" style={{ color: 'var(--text-muted)' }}>{d}</p>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {calCells.map((day, i) => {
              if (!day) return <div key={`pad-${i}`} />
              const deudas_dia = deudaByDay[day] || []
              const isSelected = selectedDay === day
              const isToday = esHoy(day)
              const esMesActual = calView.month === (mes - 1) && calView.year === año
              const isPast = (esMesActual && day < hoyDiaActual) || idxCal < año * 12 + (mes - 1)

              return (
                <button key={day}
                  onClick={() => setSelectedDay(isSelected ? null : day)}
                  className="flex flex-col items-center py-1.5 rounded-xl transition-all"
                  style={{
                    background: isSelected
                      ? 'color-mix(in srgb, var(--accent-main) 15%, transparent)'
                      : isToday
                        ? 'color-mix(in srgb, var(--accent-blue) 10%, transparent)'
                        : 'transparent',
                    border: 'none',
                    cursor: deudas_dia.length > 0 ? 'pointer' : 'default',
                    minHeight: 44,
                    opacity: isPast && deudas_dia.length === 0 ? 0.35 : 1,
                  }}>
                  <span className="text-[11px] font-semibold tabular-nums"
                    style={{
                      color: isToday ? 'var(--accent-blue)'
                        : isSelected ? 'var(--accent-main)'
                          : isPast ? 'var(--text-muted)'
                            : 'var(--text-secondary)',
                    }}>
                    {day}
                  </span>
                  {deudas_dia.length > 0 && (
                    <div className="flex gap-0.5 mt-1 flex-wrap justify-center" style={{ maxWidth: 28 }}>
                      {deudas_dia.slice(0, 3).map((d, idx) => (
                        <div key={idx} className="w-1.5 h-1.5 rounded-full"
                          style={{
                            background: d.pagada ? 'var(--accent-green)' : isPast ? 'var(--accent-rose)' : (d.color || 'var(--accent-rose)'),
                            opacity: d.pagada ? 1 : isPast ? 0.7 : 1,
                          }} />
                      ))}
                      {deudas_dia.length > 3 && (
                        <div className="w-1.5 h-1.5 rounded-full" style={{ background: 'var(--text-muted)' }} />
                      )}
                    </div>
                  )}
                  {isPast && deudas_dia.some(d => !d.pagada) && (
                    <span className="text-[7px] font-bold mt-0.5" style={{ color: 'var(--accent-rose)', lineHeight: 1 }}>!</span>
                  )}
                </button>
              )
            })}
          </div>

          {selectedDay && deudaByDay[selectedDay] && (
            <div className="mt-4 pt-3 border-t space-y-2" style={{ borderColor: 'var(--border-glass)' }}>
              <p className="text-[11px] uppercase font-semibold tracking-wider" style={{ color: 'var(--text-muted)' }}>
                Pagos del día {selectedDay}
              </p>
              {deudaByDay[selectedDay].map(d => (
                <div key={d.id} className="flex items-center gap-2.5 px-2 py-2 rounded-xl" style={{ background: 'var(--bg-secondary)' }}>
                  <span className="text-base">{d.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{d.nombre}</p>
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {d.tipo === 'medeben' ? 'Me deben cobrar' : 'Debo pagar'}
                    </p>
                  </div>
                  <p className="text-xs font-semibold tabular-nums" style={{ color: d.color || 'var(--accent-rose)' }}>
                    {formatCurrency(d.importe)}
                  </p>
                  {d.pagada
                    ? <Check size={13} strokeWidth={2.5} style={{ color: 'var(--accent-green)', flexShrink: 0 }} />
                    : <div className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ background: 'color-mix(in srgb, var(--accent-rose) 20%, transparent)', border: '1.5px solid var(--accent-rose)' }} />
                  }
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-3 mt-3 pt-2 border-t flex-wrap" style={{ borderColor: 'var(--border-glass)' }}>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full" style={{ background: 'var(--accent-green)' }} />
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Pagado</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 rounded-full" style={{ background: 'var(--accent-rose)' }} />
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Pendiente</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold" style={{ color: 'var(--accent-rose)' }}>!</span>
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Vencido</span>
            </div>
            <div className="flex items-center gap-1 ml-auto">
              <div className="w-4 h-4 rounded-md" style={{ background: 'color-mix(in srgb, var(--accent-blue) 10%, transparent)' }} />
              <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Hoy</span>
            </div>
          </div>
        </div>
      )}

      {/* Lista */}
      {loading ? (
        <div className="space-y-3 py-2">
          {[1, 2, 3].map(i => (
            <div key={i} className="rounded-2xl p-4" style={{ border: '1px solid var(--border-glass)' }}>
              <div className="flex items-center gap-3">
                <div className="skeleton w-10 h-10 rounded-2xl flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3 w-2/5" />
                  <div className="skeleton h-2.5 w-3/5" />
                </div>
                <div className="skeleton h-4 w-20" />
              </div>
            </div>
          ))}
        </div>
      ) : vista === 'historial' && deudasFiltradas.length > 0 ? (
        <HistorialDeudas
          deudas={deudasFiltradas}
          movimientos={movimientos}
          formatCurrency={formatCurrency}
          onEliminarDeuda={handleDeleteDeuda}
          onEliminarMov={handleDeleteMov}
        />
      ) : activas.length === 0 && deudasFiltradas.length > 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-16 px-6">
          <p className="text-2xl mb-2">🎉</p>
          <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }}>No tienes deudas activas</p>
          <button onClick={() => setVista('historial')} className="ff-btn-ghost !w-auto">Ver historial</button>
        </div>
      ) : deudas.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-20 px-6">
          <p className="text-sm mb-6" style={{ color: 'var(--text-muted)' }}>
            No hay deudas registradas
          </p>
          <button onClick={abrirNueva} className="ff-btn-primary !w-auto min-w-[200px]">
            Agregar primera deuda
          </button>
        </div>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={activas.map(d => d.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {activas.map((d, i) => {
                const cfg = TIPO_CONFIG[d.tipo_deuda] || TIPO_CONFIG.tarjeta
                const isExp = expandido === d.id
                const isTabla = tablaVisible === d.id
                const isActiva = cardActiva === d.id
                const movsDeuda = movimientos[d.id] || []
                const prox = proximaLetra(d, movsDeuda)
                const dias = prox?.dias ?? null
                const urgencia = urgenciaColor(dias)
                const fechaProx = prox?.fecha ? prox.fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : null
                // Un único indicador de estado de la letra (antes salían varios y se contradecían)
                const estadoLetra = !prox?.fecha ? null
                  : (dias <= 7)
                    ? { bg: urgencia.bg, color: urgencia.text, label: `${urgencia.label} · ${fechaProx}` }
                    : prox.enVentana
                      ? { bg: 'color-mix(in srgb, var(--accent-terra) 10%, transparent)', color: 'var(--accent-terra)', label: `Ya puedes pagar · antes del ${fechaProx}` }
                      : pagadaEsteMesLetra(d, movsDeuda)
                        ? { bg: 'color-mix(in srgb, var(--accent-green) 10%, transparent)', color: 'var(--accent-green)', label: `✓ ${d.tipo === 'medeben' ? 'Cobrada' : 'Pagada'} este mes · próxima ${fechaProx}` }
                        : { bg: 'var(--bg-secondary)', color: 'var(--text-muted)', label: `Próximo ${d.tipo === 'medeben' ? 'cobro' : 'pago'} ${fechaProx}` }
                const esCuota = d.tipo_deuda === 'cuota'
                const esMeDeben = d.tipo === 'medeben'
                const pagadaEsteMes = d.plazo_meses
                  ? letraCubierta(d, movsDeuda, mes, año)
                  : movsDeuda.some(m => m.tipo === 'pago' && m.mes === mes && m.año === año)
                const resumen = resumenLetras(d, movsDeuda)

                const montoOriginal = d.monto || d.capital || 0

                const frances = esFrances(d)
                // Préstamos con TIN: monto y pendiente ya incluyen los intereses
                const totalConInteres = frances
                  ? montoOriginal
                  : (d.tasa_interes > 0 && d.plazo_meses)
                    ? parseFloat((d.capital + (d.capital * (d.tasa_interes / 100 / 12) * d.plazo_meses)).toFixed(2))
                    : montoOriginal

                const cuotasPagadas = resumen ? resumen.pagadas : (d.pagadas || 0)
                const totalCuotas = d.plazo_meses || 1
                // Lo que queda por pagar. En préstamos antiguos (interés simple) d.pendiente no lleva
                // los intereses: se suman solo los de las cuotas que faltan (antes se sumaban todos).
                const interesExtra = Math.max(0, totalConInteres - montoOriginal)
                const pendienteMostrado = parseFloat(((d.pendiente || 0)
                  + interesExtra * Math.max(0, 1 - cuotasPagadas / totalCuotas)).toFixed(2))
                // Pagado y % salen del mismo número (antes eran dos cálculos distintos)
                const pagado = Math.max(0, parseFloat((totalConInteres - pendienteMostrado).toFixed(2)))
                const pct = totalConInteres > 0 ? Math.min(100, Math.round((pagado / totalConInteres) * 100)) : 0
                const cuotaMes = resumen ? resumen.cuota : d.cuota
                const tieneProgreso = totalConInteres > 0
                // Préstamo con intereses: cancelarlo hoy cuesta menos (no pagas los intereses futuros)
                const cancelarHoy = esMeDeben ? null : capitalVivo(d, movsDeuda)




                const movsOrdenados = [...movsDeuda].sort((a, b) => {
                  const fa = a.fecha ? new Date(a.fecha) : new Date(0)
                  const fb = b.fecha ? new Date(b.fecha) : new Date(0)
                  return fa - fb
                })

                const tieneInteres = (d.tasa_interes || d.tasa || 0) > 0
                const tablaAmort = isTabla ? generarTablaAmortizacion(d, movsDeuda) : []

                // Barra por cuotas: un trozo por cada cuota (hasta 36; con más, barra continua)
                const plan = d.plazo_meses ? planLetras(d, movsDeuda) : null
                const hayCalendario = plan && Number.isFinite(plan.start)
                const idxHoy = año * 12 + (mes - 1)
                const segmentos = d.plazo_meses > 0 && d.plazo_meses <= 36 ? (() => {
                  let marcada = false
                  return Array.from({ length: d.plazo_meses }, (_, j) => {
                    const k = hayCalendario ? plan.start + j : null
                    const pagadaSeg = hayCalendario ? plan.cubiertas.has(k) : j < cuotasPagadas
                    let estado = pagadaSeg ? 'pagada' : 'pendiente'
                    if (!pagadaSeg && hayCalendario && k < idxHoy) estado = 'atrasada'
                    else if (!pagadaSeg && !marcada) { estado = 'proxima'; marcada = true }
                    return { estado, label: hayCalendario ? `${String((k % 12) + 1).padStart(2, '0')}/${Math.floor(k / 12)}` : '' }
                  })
                })() : null
                // Botón principal: pagar la cuota del mes (y qué número de cuota es)
                const puedePagarMes = ((esCuota || (esTipoPrestamo(d.tipo_deuda) && d.cuota > 0) || (d.tipo_deuda === 'tarjeta' && d.cuota > 0)) || (esMeDeben && (d.pendiente || 0) > 0)) && d.estado !== 'pagada'
                const proxNumero = (() => {
                  if (!hayCalendario) return null
                  const obj = d.dia_corte ? mesQueCubrePago(d, movsDeuda, fechaHoy()) : { mes, año }
                  const n = obj.año * 12 + (obj.mes - 1) - plan.start + 1
                  return n >= 1 && n <= d.plazo_meses ? n : null
                })()

                return (
                  <SortableItem key={d.id} id={d.id}>
                    {(dragListeners, isDragging) => (
                      <Card
                        className="animate-enter relative overflow-hidden cursor-pointer select-none"
                        style={{ animationDelay: `${i * 0.04}s`, padding: 18, borderRadius: 26, opacity: isDragging ? 0.45 : 1 }}
                        onClick={() => setCardActiva(isActiva ? null : d.id)}>

                        {/* Brillo superior sutil (color del tema) */}
                        <div className="pointer-events-none absolute inset-x-0 top-0 h-px"
                          style={{ background: 'linear-gradient(90deg, transparent, var(--border-glass), transparent)' }} />

                        {/* ── FILA SUPERIOR: identidad + pendiente + asa (todo centrado en la misma línea) ── */}
                        <div className="flex items-center gap-3">
                          <EmojiTile emoji={d.emoji} color={d.color || cfg.color} size="lg" />
                          <div className="min-w-0 flex-1">
                            <p className="text-base font-semibold tracking-tight truncate leading-tight" style={{ color: 'var(--text-primary)' }}>
                              {d.nombre}
                            </p>
                            <p className="text-[12px] font-medium mt-0.5 truncate leading-tight" style={{ color: 'var(--text-muted)' }}>
                              {cfg.label} · {esMeDeben ? 'Me deben' : 'Debo'}
                              {hayVariosMiembros && d.quien && d.quien !== 'Ambos' ? ` · ${d.quien}` : ''}
                            </p>
                          </div>
                          {/* Importe: en PC a la derecha, en la misma línea */}
                          <div className="hidden md:flex flex-col items-end justify-center flex-shrink-0">
                            <span className="text-xl font-semibold tracking-tight tabular-nums leading-none" style={{ color: 'var(--text-primary)' }}>
                              {formatCurrency(pendienteMostrado)}
                            </span>
                            <span className="text-[11px] font-medium leading-none mt-1.5" style={{ color: 'var(--text-muted)' }}>
                              {esMeDeben ? 'por cobrar' : 'pendiente'}
                            </span>
                          </div>
                          {/* Arrastrar para ordenar: siempre en el borde derecho */}
                          <button
                            {...dragListeners}
                            onClick={e => e.stopPropagation()}
                            aria-label="Arrastrar para ordenar"
                            className="w-6 h-11 flex items-center justify-center flex-shrink-0 -mr-1.5"
                            style={{ touchAction: 'none', cursor: 'grab', background: 'none', border: 'none', padding: 0, color: 'var(--text-muted)', opacity: 0.45 }}>
                            <GripVertical size={16} />
                          </button>
                        </div>
                        {/* Importe: en el móvil, fila propia con etiqueta e importe centrados */}
                        <div className="md:hidden flex items-center justify-between mt-3 pt-3 border-t"
                          style={{ borderColor: 'var(--border-glass)' }}>
                          <span className="text-[12px] font-medium leading-none" style={{ color: 'var(--text-muted)' }}>
                            {esMeDeben ? 'Por cobrar' : 'Pendiente'}
                          </span>
                          <span className="text-xl font-semibold tracking-tight tabular-nums leading-none" style={{ color: 'var(--text-primary)' }}>
                            {formatCurrency(pendienteMostrado)}
                          </span>
                        </div>

                        {/* ── BLOQUE CENTRAL: progreso por cuotas ── */}
                        <div className="mt-4 p-3.5 rounded-2xl"
                          style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-glass)' }}>
                          {tieneProgreso && (
                            <>
                              <div className="flex items-center justify-between text-[12px] mb-2.5">
                                <span className="font-medium tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                                  {d.plazo_meses
                                    ? `${cuotasPagadas} de ${d.plazo_meses} cuotas ${esMeDeben ? 'cobradas' : 'pagadas'}`
                                    : `${esMeDeben ? 'Cobrado' : 'Pagado'} ${formatCurrency(pagado)} de ${formatCurrency(totalConInteres)}`}
                                </span>
                                <span className="font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>{pct}%</span>
                              </div>
                              {segmentos ? (
                                <div className="grid gap-1.5 h-2.5" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
                                  style={{ gridTemplateColumns: `repeat(${segmentos.length}, minmax(0, 1fr))` }}>
                                  {segmentos.map((sg, j) => (
                                    <div key={j} title={`Cuota ${j + 1}${sg.label ? ` (${sg.label})` : ''}: ${SEGMENTO[sg.estado].texto}`}
                                      className={`h-full rounded-full transition-all duration-500 ${sg.estado === 'proxima' ? 'animate-pulse' : ''}`}
                                      style={{ background: SEGMENTO[sg.estado].color }} />
                                  ))}
                                </div>
                              ) : (
                                <ProgressBar value={pagado} max={totalConInteres} color={d.color || cfg.color} className="!h-2.5" />
                              )}
                            </>
                          )}
                          <div className={`flex items-center justify-between gap-2 min-h-[26px] ${tieneProgreso ? 'mt-3' : ''}`}>
                            {d.estado === 'pagada' ? (
                              <span className="inline-flex items-center gap-1.5 h-[26px] px-2.5 rounded-lg text-[11px] font-semibold leading-none min-w-0"
                                style={{
                                  background: 'color-mix(in srgb, var(--accent-green) 10%, transparent)',
                                  color: 'var(--accent-green)',
                                  border: '1px solid color-mix(in srgb, var(--accent-green) 22%, transparent)',
                                }}>
                                {esMeDeben ? '¡Cobrada!' : '¡Saldada!'}
                              </span>
                            ) : estadoLetra ? (
                              <span className="inline-flex items-center h-[26px] px-2.5 rounded-lg text-[11px] font-semibold leading-normal min-w-0 truncate"
                                style={{
                                  background: estadoLetra.bg, color: estadoLetra.color,
                                  border: `1px solid color-mix(in srgb, ${estadoLetra.color} 22%, transparent)`,
                                }}>
                                {estadoLetra.label}
                              </span>
                            ) : (
                              <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
                                {!d.plazo_meses && esTipoPrestamo(d.tipo_deuda) ? 'Sin fecha fija' : ''}
                                {d.dia_pago ? `${!d.plazo_meses && esTipoPrestamo(d.tipo_deuda) ? ' · ' : ''}${esMeDeben ? 'Cobro' : 'Pago'} día ${d.dia_pago}` : ''}
                              </span>
                            )}
                            {cuotaMes > 0 && (
                              <span className="text-[11px] font-medium tabular-nums leading-none flex-shrink-0" style={{ color: 'var(--text-muted)' }}>
                                {formatCurrency(cuotaMes)}/mes
                              </span>
                            )}
                          </div>
                        </div>

                        {/* ── DETALLES (desplegable): cifras, etiquetas y más acciones ── */}
                        <div className={`transition-all duration-300 overflow-hidden ${isActiva ? 'max-h-[900px] opacity-100' : 'max-h-0 opacity-0'}`}>
                          <div className="pt-4 mt-4 border-t space-y-4" style={{ borderColor: 'var(--border-glass)' }}>

                            {/* Cifras: 2 columnas en móvil, 4 en escritorio */}
                            {(() => {
                              const celdas = [
                                { l: esMeDeben ? 'Prestado' : 'Total a pagar', v: formatCurrency(totalConInteres) },
                                { l: esMeDeben ? 'Cobrado' : 'Pagado', v: formatCurrency(pagado), color: 'var(--accent-green)' },
                                cuotaMes > 0
                                  ? { l: 'Cuota al mes', v: `${formatCurrency(cuotaMes)}/mes` }
                                  : { l: 'Cuota al mes', v: 'Sin fecha fija' },
                                ...(d.tasa_interes > 0 ? [{
                                  l: 'Interés al año', v: `${formatoPct(d.tasa_interes)} %`,
                                  info: 'Lo que te cobran por el préstamo cada año. En el contrato suele aparecer como «TIN».',
                                }] : []),
                                ...(cancelarHoy != null && cancelarHoy < pendienteMostrado - 0.01 ? [{
                                  l: 'Para cancelarlo hoy', v: `≈ ${formatCurrency(cancelarHoy)}`,
                                  info: 'Si lo pagas todo de una vez hoy, no pagas los intereses de los meses que faltan. Es una estimación: el importe exacto te lo da el banco.',
                                }] : []),
                                ...(d.dia_pago ? [{ l: esMeDeben ? 'Día de cobro' : 'Día de pago', v: `Día ${d.dia_pago}` }] : []),
                              ]
                              // Columnas en PC: 2, 3 o 4 según cuántas cifras haya, para que no queden huecos
                              const n = celdas.length
                              const colsPc = n <= 4 ? n : 3
                              const sobraMovil = n % 2 ? 2 : 1
                              const sobraPc = n % colsPc ? colsPc - (n % colsPc) + 1 : 1
                              return (
                                <div className={`grid grid-cols-2 ${GRID_PC[colsPc]} gap-px rounded-2xl overflow-hidden`}
                                  style={{ background: 'var(--border-glass)', border: '1px solid var(--border-glass)' }}>
                                  {celdas.map((c, j) => (
                                    <div key={c.l}
                                      className={`p-3.5 flex flex-col justify-center min-h-[64px] ${j === n - 1 ? `${SPAN_MOVIL[sobraMovil]} ${SPAN_PC[sobraPc]}` : ''}`}
                                      style={{ background: 'var(--bg-card)' }}>
                                      <span className="flex items-center h-4 text-[10px] font-semibold uppercase tracking-wider leading-none" style={{ color: 'var(--text-muted)' }}>
                                        {c.l}{c.info && <InfoTip size={10}>{c.info}</InfoTip>}
                                      </span>
                                      <span className="text-sm font-bold tabular-nums mt-1.5 leading-none" style={{ color: c.color || 'var(--text-primary)' }}>
                                        {c.v}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )
                            })()}

                            {/* Etiquetas: tipo · dirección · categoría · responsable */}
                            <div>
                              <span className="block text-[10px] font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
                                Etiquetas
                              </span>
                              <div className="ff-autogrid">
                                <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-lg text-[11px] font-semibold uppercase tracking-wide leading-none"
                                  style={{
                                    background: `color-mix(in srgb, ${cfg.color} 12%, transparent)`, color: cfg.color,
                                    border: `1px solid color-mix(in srgb, ${cfg.color} 22%, transparent)`,
                                  }}>
                                  {cfg.label}
                                </span>
                                <span className="inline-flex items-center justify-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-semibold leading-none"
                                  style={{
                                    background: `color-mix(in srgb, ${esMeDeben ? 'var(--accent-green)' : 'var(--accent-rose)'} 10%, transparent)`,
                                    color: esMeDeben ? 'var(--accent-green)' : 'var(--accent-rose)',
                                    border: `1px solid color-mix(in srgb, ${esMeDeben ? 'var(--accent-green)' : 'var(--accent-rose)'} 22%, transparent)`,
                                  }}>
                                  {esMeDeben ? '🤝 Me deben' : '💸 Debo'}
                                </span>
                                {d.categoria && !esMeDeben && (
                                  <span className="inline-flex items-center justify-center h-7 px-2.5 rounded-lg text-[11px] font-medium leading-none"
                                    style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)', border: '1px solid var(--border-glass)' }}>
                                    {CATEGORIA_LABEL[d.categoria] || d.categoria}
                                  </span>
                                )}
                                {hayVariosMiembros && d.quien && d.quien !== 'Ambos' && (
                                  <span className="inline-flex items-center justify-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-medium leading-none"
                                    style={{
                                      background: 'color-mix(in srgb, var(--accent-blue) 10%, transparent)', color: 'var(--accent-blue)',
                                      border: '1px solid color-mix(in srgb, var(--accent-blue) 22%, transparent)',
                                    }}>
                                    👤 {d.quien}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Más acciones */}
                            <div>
                              <div className="ff-autogrid">
                                <AccionBtn icon={ArrowUpRight}
                                  onClick={() => abrirPago(d, movsDeuda, esMeDeben)}
                                  bg="color-mix(in srgb, var(--accent-green) 8%, transparent)" color="var(--accent-green)">
                                  {esMeDeben ? '+ Cobro' : '+ Pago'}
                                </AccionBtn>
                                <AccionBtn icon={ArrowDownRight}
                                  onClick={() => {
                                    setModalMov(d.id)
                                    setFormMov({ tipo: 'cargo', descripcion: '', monto: '', fecha: fechaHoy() })
                                  }}
                                  bg={esMeDeben ? 'color-mix(in srgb, var(--accent-blue) 10%, transparent)' : 'color-mix(in srgb, var(--accent-rose) 10%, transparent)'}
                                  color={esMeDeben ? 'var(--accent-blue)' : 'var(--accent-rose)'}>
                                  {esMeDeben ? 'Presté más' : 'Añadir deuda'}
                                </AccionBtn>
                                <AccionBtn icon={List} activo={isExp}
                                  onClick={() => {
                                    const nuevoExp = isExp ? null : d.id
                                    setExpandido(nuevoExp)
                                    if (nuevoExp) setTablaVisible(null)
                                  }}
                                  bg="var(--bg-secondary)" color={isExp ? 'var(--accent-blue)' : 'var(--text-secondary)'}>
                                  Movimientos
                                </AccionBtn>
                                {d.plazo_meses > 0 && (
                                  <AccionBtn icon={Table2} activo={isTabla}
                                    onClick={() => {
                                      const nuevaTabla = isTabla ? null : d.id
                                      setTablaVisible(nuevaTabla)
                                      if (nuevaTabla) setExpandido(null)
                                    }}
                                    bg="var(--bg-secondary)" color={isTabla ? 'var(--accent-violet)' : 'var(--text-secondary)'}>
                                    Cuotas mes a mes
                                  </AccionBtn>
                                )}
                                {d.telefono && (
                                  <AccionBtn icon={MessageCircle}
                                    onClick={() => {
                                      const phone = d.telefono.replace(/\D/g, '')
                                      const monto = formatCurrency(Math.min(cuotaMes || d.pendiente || 0, d.pendiente || Infinity))
                                      const msg = esMeDeben
                                        ? `Hola! 👋 Te recuerdo el pago de *${d.nombre}* por *${monto}*. ¡Gracias! 🙏`
                                        : `Hola! 👋 Te confirmo el pago de *${d.nombre}* por *${monto}*. ✅`
                                      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank')
                                    }}
                                    bg="color-mix(in srgb, var(--accent-green) 10%, transparent)" color="var(--accent-green)">
                                    WhatsApp
                                  </AccionBtn>
                                )}
                                {/* Editar y eliminar a la vista (antes estaban dentro de «Más») */}
                                <AccionBtn icon={Pencil} onClick={() => abrirEdicion(d)}
                                  bg="color-mix(in srgb, var(--accent-blue) 10%, transparent)" color="var(--accent-blue)">
                                  Editar
                                </AccionBtn>
                                <AccionBtn icon={Trash2} onClick={() => handleDeleteDeuda(d.id)}
                                  bg="color-mix(in srgb, var(--accent-rose) 8%, transparent)" color="var(--accent-rose)">
                                  Eliminar
                                </AccionBtn>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* ── BARRA INFERIOR: Detalles + acción principal (misma altura, color del tema) ── */}
                        <div className="mt-4 pt-3.5 border-t flex items-center justify-between gap-2"
                          style={{ borderColor: 'var(--border-glass)' }}>
                          <button type="button"
                            onClick={e => { e.stopPropagation(); setCardActiva(isActiva ? null : d.id) }}
                            className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold leading-none transition-colors flex-shrink-0"
                            style={{ background: 'var(--bg-secondary)', color: 'var(--text-secondary)', border: '1px solid var(--border-glass)' }}>
                            Detalles
                            <ChevronDown size={14} className="transition-transform duration-200"
                              style={{ transform: isActiva ? 'rotate(180deg)' : 'none', color: 'var(--text-muted)' }} />
                          </button>
                          {puedePagarMes ? (
                            <button type="button" disabled={saving || pagadaEsteMes}
                              onClick={e => { e.stopPropagation(); handleMarcarPagada(d) }}
                              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold leading-none transition-all active:scale-[0.97] disabled:opacity-50 flex-shrink-0 max-w-[60%]"
                              style={BTN_PRINCIPAL}>
                              <Check size={14} strokeWidth={2.75} className="flex-shrink-0" />
                              <span className="truncate leading-normal">
                                {pagadaEsteMes
                                  ? (esMeDeben ? 'Cobrado este mes' : 'Pagado este mes')
                                  : `${esMeDeben ? 'Cobrar' : 'Pagar'} ${proxNumero ? `cuota ${proxNumero}` : 'este mes'}`}
                              </span>
                            </button>
                          ) : (
                            <button type="button"
                              onClick={e => { e.stopPropagation(); abrirPago(d, movsDeuda, esMeDeben) }}
                              className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-xl text-[12px] font-semibold leading-none transition-all active:scale-[0.97] flex-shrink-0 max-w-[60%]"
                              style={BTN_PRINCIPAL}>
                              <Plus size={14} strokeWidth={2.75} className="flex-shrink-0" />
                              <span className="truncate leading-normal">{esMeDeben ? 'Apuntar cobro' : 'Apuntar pago'}</span>
                            </button>
                          )}
                        </div>

                        {/* ── HISTORIAL ── */}
                        {isExp && (
                          <div className="mt-3 pt-3 border-t" style={{ borderColor: 'var(--border-glass)' }}
                            onClick={e => e.stopPropagation()}>
                            <p className="text-[11px] uppercase font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
                              Movimientos
                            </p>
                            {montoOriginal > 0 && (
                              <div className="flex items-center gap-2 py-1.5 px-2 rounded-lg mb-1"
                                style={{ background: 'var(--bg-secondary)' }}>
                                <div className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                                  style={{ background: 'color-mix(in srgb, var(--text-muted) 12%, transparent)' }}>
                                  <span className="text-[11px]">{d.emoji}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>Deuda registrada</p>
                                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                    {d.fecha_primer_pago
                                      ? new Date(d.fecha_primer_pago + 'T12:00:00').toLocaleDateString('es-ES')
                                      : new Date(d.created_at).toLocaleDateString('es-ES')}
                                  </p>
                                </div>
                                <p className="text-xs font-semibold tabular-nums flex-shrink-0" style={{ color: 'var(--text-secondary)' }}>
                                  {formatCurrency(totalConInteres)}
                                </p>
                              </div>
                            )}
                            {movsOrdenados.length === 0 ? (
                              <p className="text-[11px] italic text-center py-2" style={{ color: 'var(--text-muted)' }}>Todavía no hay pagos</p>
                            ) : movsOrdenados.map(m => (
                              <div key={m.id}
                                className="flex items-center gap-2 py-1.5 px-2 rounded-lg transition-colors"
                                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-secondary)'}
                                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                                <div className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                                  style={{
                                    background: m.tipo === 'pago'
                                      ? 'color-mix(in srgb, var(--accent-green) 10%, transparent)'
                                      : 'color-mix(in srgb, var(--accent-rose)  10%, transparent)',
                                  }}>
                                  {m.tipo === 'pago'
                                    ? <ArrowUpRight size={11} style={{ color: 'var(--accent-green)' }} />
                                    : <ArrowDownRight size={11} style={{ color: 'var(--accent-rose)' }} />}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{m.descripcion}</p>
                                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                    {m.fecha ? new Date(m.fecha + 'T12:00:00').toLocaleDateString('es-ES') : '—'}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1 flex-shrink-0">
                                  <p className="text-xs font-semibold tabular-nums"
                                    style={{ color: m.tipo === 'pago' ? 'var(--accent-green)' : 'var(--accent-rose)' }}>
                                    {m.tipo === 'pago' ? '−' : '+'}{formatCurrency(m.monto)}
                                  </p>
                                  <button
                                    onClick={e => {
                                      e.stopPropagation()
                                      setEditandoMov(m)
                                      setFormMov({ tipo: m.tipo, descripcion: m.descripcion, monto: m.monto?.toString() || '', fecha: m.fecha })
                                    }}
                                    className="p-1 rounded-lg transition-opacity"
                                    style={{ color: 'var(--accent-blue)', opacity: 0.7 }}
                                    onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                                    onMouseLeave={e => e.currentTarget.style.opacity = '0.7'}
                                    title="Editar movimiento">
                                    <Pencil size={11} />
                                  </button>
                                  <button
                                    onClick={e => { e.stopPropagation(); handleDeleteMov(m) }}
                                    className="p-1 rounded-lg transition-opacity"
                                    style={{ color: 'var(--accent-rose)', opacity: 0.7 }}
                                    onMouseEnter={e => e.currentTarget.style.opacity = '1'}
                                    onMouseLeave={e => e.currentTarget.style.opacity = '0.7'}
                                    title="Borrar y revertir">
                                    <Trash2 size={11} />
                                  </button>
                                </div>
                              </div>
                            ))}
                            {montoOriginal > 0 && (
                              <div className="flex justify-between items-center mt-2 pt-2 border-t px-2"
                                style={{ borderColor: 'var(--border-glass)' }}>
                                <span className="text-[11px] font-semibold uppercase" style={{ color: 'var(--text-muted)' }}>{esMeDeben ? 'Te queda por cobrar' : 'Te queda por pagar'}</span>
                                <span className="text-xs font-semibold tabular-nums"
                                  style={{ color: d.pendiente > 0 ? (d.color || cfg.color) : 'var(--accent-green)' }}>
                                  {formatCurrency(pendienteMostrado)}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* ── TABLA AMORTIZACIÓN ── */}
                        {isTabla && (
                          <div className="mt-3 pt-3 border-t" style={{ borderColor: 'var(--border-glass)' }}
                            onClick={e => e.stopPropagation()}>
                            <p className="text-[11px] uppercase font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>
                              {d.plazo_meses ? 'Cuotas mes a mes' : 'Movimientos'} · {d.nombre}
                            </p>
                            <div className="overflow-x-auto -mx-2">
                              {tablaAmort.length > 0 && (
                                <table className="w-full text-[11px]" style={{ minWidth: tieneInteres ? 380 : 280 }}>
                                  <thead>
                                    <tr style={{ color: 'var(--text-muted)' }}>
                                      <th className="px-2 py-1 text-left font-semibold uppercase">#</th>
                                      <th className="px-2 py-1 text-left font-semibold uppercase">Mes</th>
                                      <th className="px-2 py-1 text-right font-semibold uppercase">Cuota</th>
                                      {tieneInteres && (
                                        <>
                                          <th className="px-2 py-1 text-right font-semibold uppercase whitespace-nowrap">Baja la deuda<InfoTip size={10}>La parte de la cuota que de verdad reduce lo que te prestaron.</InfoTip></th>
                                          <th className="px-2 py-1 text-right font-semibold uppercase whitespace-nowrap">Intereses<InfoTip size={10}>La parte de la cuota que se queda el banco como cobro por prestarte.</InfoTip></th>
                                        </>
                                      )}
                                      <th className="px-2 py-1 text-right font-semibold uppercase whitespace-nowrap">Te queda<InfoTip size={10}>Lo que quedará por pagar después de esa cuota.</InfoTip></th>
                                      <th className="px-2 py-1 text-center font-semibold uppercase">Estado</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {tablaAmort.map(row => {
                                      const esActual = row.mes === mes && row.año === año
                                      return (
                                        <tr key={row.periodo}
                                          style={{
                                            background: row.parcial
                                              ? 'color-mix(in srgb, var(--accent-terra) 6%, transparent)'
                                              : row.pagada
                                                ? 'color-mix(in srgb, var(--accent-green) 6%, transparent)'
                                                : esActual
                                                  ? 'color-mix(in srgb, var(--accent-violet) 6%, transparent)'
                                                  : 'transparent',
                                          }}>
                                          <td className="px-2 py-1.5 font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>{row.periodo}</td>
                                          <td className="px-2 py-1.5 font-semibold" style={{ color: esActual ? 'var(--accent-violet)' : 'var(--text-secondary)' }}>
                                            {row.fechaLabel}
                                            {esActual && (
                                              <span className="ml-1 text-[10px] px-1 rounded"
                                                style={{ background: 'color-mix(in srgb, var(--accent-violet) 20%, transparent)', color: 'var(--accent-violet)' }}>
                                                hoy
                                              </span>
                                            )}
                                          </td>
                                          <td className="px-2 py-1.5 text-right tabular-nums" style={{ color: 'var(--text-primary)' }}>
                                            {row.parcial ? (
                                              <span>
                                                <span className="line-through opacity-40">{formatCurrency(row.cuotaPlan)}</span>
                                                {' '}
                                                <span className="font-semibold" style={{ color: 'var(--accent-terra)' }}>{formatCurrency(row.cuotaReal)}</span>
                                              </span>
                                            ) : (
                                              <span className="font-semibold">{formatCurrency(row.cuota)}</span>
                                            )}
                                          </td>
                                          {tieneInteres && (
                                            <>
                                              <td className="px-2 py-1.5 text-right tabular-nums" style={{ color: 'var(--accent-blue)' }}>{formatCurrency(row.capital)}</td>
                                              <td className="px-2 py-1.5 text-right tabular-nums" style={{ color: 'var(--accent-rose)' }}>{formatCurrency(row.interes)}</td>
                                            </>
                                          )}
                                          <td className="px-2 py-1.5 text-right font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>{formatCurrency(row.saldo)}</td>
                                          <td className="px-2 py-1.5 text-center">
                                            {row.parcial ? <span title="Pago parcial" style={{ color: 'var(--accent-terra)' }}>≈</span>
                                              : row.pagada ? <span title={row.abono ? 'Pagado antes de usar la app' : 'Pagada'} style={{ color: 'var(--accent-green)' }}>✓</span>
                                                : row.vencida ? <span style={{ color: 'var(--accent-rose)' }}>!</span>
                                                  : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                                          </td>
                                        </tr>
                                      )
                                    })}
                                  </tbody>
                                  <tfoot>
                                    <tr style={{ borderTop: '1px solid var(--border-glass)' }}>
                                      <td colSpan={2} className="px-2 py-1.5 font-semibold text-[11px] uppercase" style={{ color: 'var(--text-muted)' }}>Total</td>
                                      <td className="px-2 py-1.5 text-right font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                                        {formatCurrency(tablaAmort.reduce((s, r) => s + r.cuota, 0))}
                                      </td>
                                      {tieneInteres && (
                                        <>
                                          <td className="px-2 py-1.5 text-right font-semibold tabular-nums" style={{ color: 'var(--accent-blue)' }}>
                                            {formatCurrency(tablaAmort.reduce((s, r) => s + r.capital, 0))}
                                          </td>
                                          <td className="px-2 py-1.5 text-right font-semibold tabular-nums" style={{ color: 'var(--accent-rose)' }}>
                                            {formatCurrency(tablaAmort.reduce((s, r) => s + r.interes, 0))}
                                          </td>
                                        </>
                                      )}
                                      <td colSpan={2} />
                                    </tr>
                                  </tfoot>
                                </table>
                              )}
                              {tablaAmort.length === 0 && (
                                <table className="w-full text-[11px]" style={{ minWidth: 280 }}>
                                  <thead>
                                    <tr style={{ color: 'var(--text-muted)' }}>
                                      <th className="px-2 py-1 text-left font-semibold uppercase">Fecha</th>
                                      <th className="px-2 py-1 text-left font-semibold uppercase">Descripción</th>
                                      <th className="px-2 py-1 text-right font-semibold uppercase">Monto</th>
                                      <th className="px-2 py-1 text-center font-semibold uppercase">Tipo</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    <tr>
                                      <td className="px-2 py-1.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                                        {new Date(d.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' })}
                                      </td>
                                      <td className="px-2 py-1.5" style={{ color: 'var(--text-secondary)' }}>{d.descripcion || d.nombre}</td>
                                      <td className="px-2 py-1.5 text-right font-semibold tabular-nums" style={{ color: 'var(--accent-rose)' }}>
                                        +{formatCurrency(d.capital || d.monto || 0)}
                                      </td>
                                      <td className="px-2 py-1.5 text-center">
                                        <span className="px-1.5 py-0.5 rounded-full font-semibold"
                                          style={{ background: 'color-mix(in srgb, var(--text-muted) 12%, transparent)', color: 'var(--text-muted)' }}>
                                          Deuda inicial
                                        </span>
                                      </td>
                                    </tr>
                                    {movsOrdenados.map(m => (
                                      <tr key={m.id}>
                                        <td className="px-2 py-1.5 tabular-nums" style={{ color: 'var(--text-muted)' }}>
                                          {m.fecha ? new Date(m.fecha + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: '2-digit' }) : '—'}
                                        </td>
                                        <td className="px-2 py-1.5 truncate max-w-[120px]" style={{ color: 'var(--text-secondary)' }}>{m.descripcion || '—'}</td>
                                        <td className="px-2 py-1.5 text-right font-semibold tabular-nums"
                                          style={{ color: m.tipo === 'pago' ? 'var(--accent-green)' : 'var(--accent-rose)' }}>
                                          {m.tipo === 'pago' ? '−' : '+'}{formatCurrency(m.monto)}
                                        </td>
                                        <td className="px-2 py-1.5 text-center">
                                          <span className="px-1.5 py-0.5 rounded-full font-semibold"
                                            style={{
                                              background: m.tipo === 'pago'
                                                ? 'color-mix(in srgb, var(--accent-green) 12%, transparent)'
                                                : 'color-mix(in srgb, var(--accent-rose) 12%, transparent)',
                                              color: m.tipo === 'pago' ? 'var(--accent-green)' : 'var(--accent-rose)',
                                            }}>
                                            {m.tipo === 'cargo' ? 'Más deuda' : 'Pago'}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </div>
                            {tablaAmort.length > 0 && (
                              <p className="text-[10px] mt-1.5 px-2" style={{ color: 'var(--text-muted)' }}>
                                ✓ pagada · ≈ pagaste menos · ! atrasada · — por pagar{!tieneInteres ? ' · si pagas de más, las cuotas que quedan bajan' : ''}
                              </p>
                            )}
                          </div>
                        )}

                      </Card>
                    )}
                  </SortableItem>
                )
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {/* ── MODAL CREAR / EDITAR DEUDA ── */}
      <Modal
        open={modalDeuda}
        onClose={() => { setModalDeuda(false); setEditandoId(null) }}
        title={editandoId ? 'Editar deuda' : 'Nueva deuda'}>

        {/* Al crear: solo 3 opciones */}
        {!editandoId && (
          <div className="space-y-2 mb-5">
            <p className="ff-label">¿Qué quieres apuntar?</p>
            {OPCIONES_NUEVA.map(o => {
              const Icon = o.icon
              const sel = opcionActual === o.key
              return (
                <button type="button" key={o.key} onClick={() => elegirOpcion(o.key)}
                  className="w-full flex items-center gap-3 py-2.5 px-3 rounded-xl text-left transition-all"
                  style={{
                    background: sel ? `color-mix(in srgb, ${o.color} 14%, transparent)` : 'var(--bg-secondary)',
                    border: `1px solid ${sel ? `color-mix(in srgb, ${o.color} 40%, transparent)` : 'var(--border-glass)'}`,
                  }}>
                  <span className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `color-mix(in srgb, ${o.color} 15%, transparent)`, color: o.color }}>
                    <Icon size={16} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold" style={{ color: sel ? o.color : 'var(--text-primary)' }}>{o.label}</span>
                    <span className="block text-[11px]" style={{ color: 'var(--text-muted)' }}>{o.desc}</span>
                  </span>
                </button>
              )
            })}
          </div>
        )}

        <div>
          {/* ── COMPRA CON TARJETA ── */}
          {tipoSeleccionado === 'tarjeta' && (
            <div className="space-y-4">
              {editandoId && (
                <TipoDeudorToggle value={formTarjeta.tipo} onChange={v => setFormTarjeta(p => ({ ...p, tipo: v }))} />
              )}
              <SelectorQuien value={formTarjeta.quien} onChange={v => setFormTarjeta(p => ({ ...p, quien: v }))}
                opciones={opcionesQuien} esMeDeben={formTarjeta.tipo === 'medeben'} />
              {misTarjetas.length > 0 && (
                <div>
                  <Etiqueta info="Si eliges una de tus tarjetas, se rellenan solos los días de cierre y de pago.">¿Con qué tarjeta?</Etiqueta>
                  <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar mt-1">
                    {misTarjetas.map(t => (
                      <button key={t.id} type="button"
                        onClick={() => { if (t.estado !== 'pausada') handleSeleccionarTarjetaPerfil(t.id) }}
                        disabled={t.estado === 'pausada'}
                        className="flex-shrink-0 px-3 py-2 rounded-xl border text-[12px] font-semibold transition-all flex items-center gap-2"
                        style={{
                          borderColor: t.estado === 'pausada' ? 'var(--border-glass)' : formTarjeta.tarjeta_id === t.id ? t.color : `${t.color}40`,
                          color: t.estado === 'pausada' ? 'var(--text-muted)' : t.color,
                          background: t.estado === 'pausada' ? 'var(--bg-secondary)' : formTarjeta.tarjeta_id === t.id ? `${t.color}12` : 'var(--bg-card)',
                          opacity: t.estado === 'pausada' ? 0.5 : 1,
                          cursor: t.estado === 'pausada' ? 'not-allowed' : 'pointer',
                        }}>
                        💳 {t.nombre_tarjeta}{t.tipo_tarjeta === 'debito' ? ' · Débito' : ''}{hayVariosMiembros && t.quien && t.quien !== 'Ambos' ? ` · ${t.quien}` : ''}
                        {t.estado === 'pausada' && (
                          <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full ml-1"
                            style={{ background: 'color-mix(in srgb, var(--accent-terra) 15%, transparent)', color: 'var(--accent-terra)' }}>
                            Pausada
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <Etiqueta>Icono</Etiqueta>
                  <input className="ff-input text-center text-xl" maxLength={8}
                    value={formTarjeta.emoji} onChange={e => setFormTarjeta(p => ({ ...p, emoji: e.target.value }))} />
                </div>
                <div className="col-span-3">
                  <Etiqueta>¿Qué compraste?</Etiqueta>
                  <input className="ff-input" required placeholder="Ej: Nevera nueva"
                    value={formTarjeta.nombre} onChange={e => setFormTarjeta(p => ({ ...p, nombre: e.target.value }))} />
                </div>
              </div>
              <CategoriaToggle value={formTarjeta.categoria} onChange={v => setFormTarjeta(p => ({ ...p, categoria: v }))} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Etiqueta>¿Cuánto costó?</Etiqueta>
                  <input className="ff-input" type="number" min="0" step="0.01" placeholder="0.00" required
                    value={formTarjeta.monto_compra} onChange={e => setFormTarjeta(p => ({ ...p, monto_compra: e.target.value }))} />
                </div>
                <div>
                  <Etiqueta info="En cuántos meses lo pagas. Pon 1 si lo pagas de una vez.">¿En cuántas cuotas?</Etiqueta>
                  <input className="ff-input" type="number" min="1" placeholder="1" required
                    value={formTarjeta.num_cuotas} onChange={e => setFormTarjeta(p => ({ ...p, num_cuotas: e.target.value }))} />
                </div>
              </div>
              {formTarjeta.monto_compra && formTarjeta.num_cuotas && (
                <div className="px-3 py-2 rounded-xl text-[12px] font-semibold"
                  style={{ background: 'color-mix(in srgb, var(--accent-violet) 8%, transparent)', color: 'var(--accent-violet)' }}>
                  Pagarás {formatCurrency(parseFloat(formTarjeta.monto_compra) / parseInt(formTarjeta.num_cuotas) || 0)} al mes
                </div>
              )}
              <div>
                <Etiqueta>Fecha de la compra</Etiqueta>
                <DatePicker
                  value={formTarjeta.fecha_operacion}
                  onChange={date => setFormTarjeta(p => ({ ...p, fecha_operacion: date }))}
                  placeholder="Fecha"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Etiqueta info="El día en que el banco cierra el mes de la tarjeta (en el extracto pone «fecha de corte»). Lo que compras después de ese día se paga un mes más tarde. Si no lo sabes, déjalo vacío.">Día de cierre</Etiqueta>
                  <input className="ff-input" type="number" min="1" max="31" placeholder="Ej: 23"
                    value={formTarjeta.dia_corte} onChange={e => setFormTarjeta(p => ({ ...p, dia_corte: e.target.value }))} />
                </div>
                <div>
                  <Etiqueta info="Hasta qué día del mes puedes pagar la tarjeta sin recargo.">Último día para pagar</Etiqueta>
                  <input className="ff-input" type="number" min="1" max="31" placeholder="Ej: 3"
                    value={formTarjeta.dia_pago} onChange={e => setFormTarjeta(p => ({ ...p, dia_pago: e.target.value }))} />
                </div>
              </div>
              {formTarjeta.fecha_operacion && formTarjeta.dia_pago && (() => {
                const prox = proximaLetra({
                  tipo_deuda: 'tarjeta', estado: 'activa', cuota: 1, plazo_meses: parseInt(formTarjeta.num_cuotas) || 1,
                  fecha_primer_pago: formTarjeta.fecha_operacion,
                  dia_pago: parseInt(formTarjeta.dia_pago), dia_corte: parseInt(formTarjeta.dia_corte) || null,
                }, [], new Date(formTarjeta.fecha_operacion + 'T12:00:00'))
                if (!prox?.fecha) return null
                const fmt = dt => dt.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
                return (
                  <p className="text-[12px] px-1" style={{ color: 'var(--text-muted)' }}>
                    Primer pago antes del <b style={{ color: 'var(--text-secondary)' }}>{fmt(prox.fecha)}</b>
                  </p>
                )
              })()}
              {!editandoId && bloqueYaPagado('tarjeta', formTarjeta, setFormTarjeta)}
              <MasOpciones>
                <CamposExtra form={formTarjeta} setForm={setFormTarjeta} colors={themeColors} />
              </MasOpciones>
            </div>
          )}

          {/* ── PRÉSTAMO / A PLAZOS (lo que debo) o DINERO PRESTADO (me deben) ── */}
          {esTipoPrestamo(tipoSeleccionado) && (() => {
            const meDeben = formPrestamo.tipo === 'medeben' && tipoSeleccionado === 'prestamo'
            return (
            <div className="space-y-4">
              {editandoId && tipoSeleccionado === 'prestamo' && (
                <TipoDeudorToggle value={formPrestamo.tipo} onChange={v => setFormPrestamo(p => ({ ...p, tipo: v }))} />
              )}
              <SelectorQuien value={formPrestamo.quien} onChange={v => setFormPrestamo(p => ({ ...p, quien: v }))}
                opciones={opcionesQuien} esMeDeben={meDeben} />
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <Etiqueta>Icono</Etiqueta>
                  <input className="ff-input text-center text-xl" maxLength={8}
                    value={formPrestamo.emoji} onChange={e => setFormPrestamo(p => ({ ...p, emoji: e.target.value }))} />
                </div>
                <div className="col-span-3">
                  <Etiqueta>{meDeben ? '¿A quién se lo prestaste?' : '¿Qué es?'}</Etiqueta>
                  <input className="ff-input" required placeholder={meDeben ? 'Ej: Juan' : 'Ej: Préstamo coche, Klarna batidora…'}
                    value={formPrestamo.nombre} onChange={e => setFormPrestamo(p => ({ ...p, nombre: e.target.value }))} />
                </div>
              </div>
              {!meDeben && (
                <CategoriaToggle value={formPrestamo.categoria} onChange={v => setFormPrestamo(p => ({ ...p, categoria: v }))} />
              )}
              <div>
                <Etiqueta info={meDeben ? 'El dinero que le diste, sin contar intereses.' : 'El dinero que te prestaron o el precio de lo que compraste, sin contar intereses.'}>
                  {meDeben ? '¿Cuánto le prestaste?' : '¿Cuánto te prestaron o cuánto costó?'}
                </Etiqueta>
                <input className="ff-input" type="number" min="0" step="0.01" placeholder="0.00" required
                  value={formPrestamo.capital} onChange={e => setFormPrestamo(p => ({ ...p, capital: e.target.value }))} />
              </div>

              {/* ── Intereses ── */}
              <div>
                <Etiqueta className="mb-2" info="Los intereses son lo que se paga de más por el préstamo. Si devuelves lo mismo que te dieron, elige «No».">¿Tiene intereses?</Etiqueta>
                <div className="grid grid-cols-2 gap-2">
                  {[{ v: false, l: 'No' }, { v: true, l: 'Sí' }].map(c => (
                    <button type="button" key={String(c.v)}
                      onClick={() => setFormPrestamo(p => ({ ...p, tiene_interes: c.v, tasa_interes: '' }))}
                      className="py-2.5 rounded-xl text-[12px] font-semibold transition-all"
                      style={{
                        background: formPrestamo.tiene_interes === c.v ? 'color-mix(in srgb, var(--accent-rose) 10%, transparent)' : 'var(--bg-secondary)',
                        color: formPrestamo.tiene_interes === c.v ? 'var(--accent-rose)' : 'var(--text-muted)',
                        border: `1px solid ${formPrestamo.tiene_interes === c.v ? 'color-mix(in srgb, var(--accent-rose) 30%, transparent)' : 'var(--border-glass)'}`,
                      }}>
                      {c.l}
                    </button>
                  ))}
                </div>

                {formPrestamo.tiene_interes && (
                  <div className="mt-3 space-y-2">
                    <div>
                      <Etiqueta info="El % que cobran al año. En el contrato del banco aparece como «TIN». No pongas la TAE: esa es otra cifra que solo sirve para comparar préstamos.">
                        Interés {formPrestamo.periodo_tasa === 'mensual' ? 'al mes' : 'al año'} (%)
                      </Etiqueta>
                      <input className="ff-input" type="number" min="0" step="0.01"
                        placeholder={formPrestamo.periodo_tasa === 'mensual' ? 'Ej: 0.65' : 'Ej: 7.95'}
                        value={formPrestamo.tasa_interes}
                        onChange={e => setFormPrestamo(p => ({ ...p, tasa_interes: e.target.value }))} />
                    </div>
                    <button type="button"
                      onClick={() => setFormPrestamo(p => ({ ...p, periodo_tasa: p.periodo_tasa === 'mensual' ? 'anual' : 'mensual', tasa_interes: '' }))}
                      className="text-[11px] font-semibold" style={{ color: 'var(--accent-main)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                      {formPrestamo.periodo_tasa === 'mensual' ? 'Me lo dieron al año' : '¿Te dieron el interés al mes?'}
                    </button>
                    {formPrestamo.periodo_tasa === 'mensual' && parseFloat(formPrestamo.tasa_interes) > 0 && (
                      <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                        = {formatoPct(parseFloat(formPrestamo.tasa_interes) * 12)} % al año
                      </p>
                    )}
                    {/* Aviso si el interés es muy alto: casi siempre es que se eligió "al mes" por error */}
                    {(() => {
                      const t = parseFloat(String(formPrestamo.tasa_interes).replace(',', '.')) || 0
                      const anual = formPrestamo.periodo_tasa === 'mensual' ? t * 12 : t
                      if (anual <= 60) return null
                      return (
                        <p className="text-[12px] font-semibold px-3 py-2 rounded-xl"
                          style={{ background: 'color-mix(in srgb, var(--accent-terra) 10%, transparent)', color: 'var(--accent-terra)' }}>
                          ⚠️ Eso es un {formatoPct(anual)} % al año, muy alto.
                          {formPrestamo.periodo_tasa === 'mensual'
                            ? ' ¿Seguro que es al mes? Casi siempre el interés del contrato es al año.'
                            : ' Revisa que sea el interés anual del contrato.'}
                        </p>
                      )
                    })()}
                  </div>
                )}
              </div>

              {/* ── Forma de devolverlo ── */}
              <div>
                <Etiqueta className="mb-2" info="«En cuotas»: se paga lo mismo cada mes durante unos meses. «Sin fecha fija»: se va devolviendo cuando se puede.">¿Cómo se devuelve?</Etiqueta>
                <div className="grid grid-cols-2 gap-2">
                  {[{ v: false, l: 'En cuotas' }, { v: true, l: 'Sin fecha fija' }].map(c => (
                    <button type="button" key={String(c.v)}
                      onClick={() => setFormPrestamo(p => ({ ...p, plazo_libre: c.v, plazo_meses: '' }))}
                      className="py-2.5 rounded-xl text-[12px] font-semibold transition-all"
                      style={{
                        background: formPrestamo.plazo_libre === c.v ? 'color-mix(in srgb, var(--accent-blue) 10%, transparent)' : 'var(--bg-secondary)',
                        color: formPrestamo.plazo_libre === c.v ? 'var(--accent-blue)' : 'var(--text-muted)',
                        border: `1px solid ${formPrestamo.plazo_libre === c.v ? 'color-mix(in srgb, var(--accent-blue) 30%, transparent)' : 'var(--border-glass)'}`,
                      }}>
                      {c.l}
                    </button>
                  ))}
                </div>
                {!formPrestamo.plazo_libre && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <Etiqueta>¿Cuántos meses?</Etiqueta>
                      <input className="ff-input" type="number" min="1" placeholder="Ej: 12"
                        value={formPrestamo.plazo_meses}
                        onChange={e => setFormPrestamo(p => ({ ...p, plazo_meses: e.target.value }))} />
                    </div>
                    <div>
                      <Etiqueta info="Si sabes cuánto pagas exactamente cada mes (sale en el contrato o en el banco), ponlo y se usará ese importe. Si lo dejas vacío, la app lo calcula.">Cuota exacta</Etiqueta>
                      <input className="ff-input" type="number" min="0" step="0.01" placeholder="Opcional"
                        value={formPrestamo.cuota_contrato}
                        onChange={e => setFormPrestamo(p => ({ ...p, cuota_contrato: e.target.value }))} />
                    </div>
                  </div>
                )}
              </div>

              {/* Resumen de lo que se pagará */}
              {formPrestamo.capital && !formPrestamo.plazo_libre && formPrestamo.plazo_meses && (() => {
                const capital = parseFloat(formPrestamo.capital) || 0
                const meses = parseInt(formPrestamo.plazo_meses) || 1
                const tasaAnual = formPrestamo.tiene_interes
                  ? tasaAnualEfectiva(formPrestamo.tasa_interes, formPrestamo.periodo_tasa)
                  : 0
                const cuotaContrato = parseFloat(formPrestamo.cuota_contrato) || 0
                const cuota = cuotaContrato > 0 ? cuotaContrato : calcularCuotaFrances(capital, tasaAnual, meses)
                const totalAPagar = totalPrestamo(capital, cuota, meses, tasaAnual)
                const interesTotal = Math.max(0, totalAPagar - capital)
                return (
                  <div className="rounded-xl overflow-hidden text-[12px]"
                    style={{ border: '1px solid color-mix(in srgb, var(--accent-rose) 20%, transparent)' }}>
                    <div className="flex items-center justify-between px-3 py-2"
                      style={{ background: 'color-mix(in srgb, var(--accent-rose) 8%, transparent)' }}>
                      <span style={{ color: 'var(--text-muted)' }}>{meDeben ? 'Te pagará cada mes' : 'Pagarás cada mes'}</span>
                      <span className="font-semibold" style={{ color: 'var(--accent-rose)' }}>
                        {formatCurrency(cuota)} × {meses}
                      </span>
                    </div>
                    {interesTotal > 0.01 && (
                      <div className="flex items-center justify-between px-3 py-2 border-t"
                        style={{ borderColor: 'color-mix(in srgb, var(--accent-rose) 15%, transparent)' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Intereses en total</span>
                        <span className="font-semibold" style={{ color: 'var(--accent-terra)' }}>+ {formatCurrency(interesTotal)}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between px-3 py-2.5 border-t"
                      style={{
                        borderColor: 'color-mix(in srgb, var(--accent-rose) 15%, transparent)',
                        background: 'color-mix(in srgb, var(--accent-rose) 12%, transparent)',
                      }}>
                      <span className="font-semibold" style={{ color: 'var(--text-secondary)' }}>{meDeben ? 'Te devolverá en total' : 'Pagarás en total'}</span>
                      <span className="font-semibold text-sm" style={{ color: 'var(--accent-rose)' }}>{formatCurrency(totalAPagar)}</span>
                    </div>
                  </div>
                )
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Etiqueta info="La fecha del primer pago (no la de firma).">Primer pago</Etiqueta>
                  <DatePicker
                    value={formPrestamo.fecha_primer_pago}
                    onChange={date => setFormPrestamo(p => ({ ...p, fecha_primer_pago: date }))}
                    placeholder="Fecha"
                  />
                </div>
                <div>
                  <Etiqueta info="Qué día de cada mes toca pagar. Sirve para avisarte y para el calendario.">Día de pago</Etiqueta>
                  <input className="ff-input" type="number" min="1" max="31" placeholder="Ej: 5"
                    value={formPrestamo.dia_pago}
                    onChange={e => setFormPrestamo(p => ({ ...p, dia_pago: e.target.value }))} />
                </div>
              </div>
              {!editandoId && bloqueYaPagado('prestamo', formPrestamo, setFormPrestamo)}
              <MasOpciones>
                <CamposExtra form={formPrestamo} setForm={setFormPrestamo} colors={themeColors} />
              </MasOpciones>
            </div>
            )
          })()}

          {/* ── PAGO FIJO (tipo antiguo "Cuota": solo al editar deudas que ya existían) ── */}
          {tipoSeleccionado === 'cuota' && (
            <div className="space-y-4">
              <TipoDeudorToggle value={formCuota.tipo} onChange={v => setFormCuota(p => ({ ...p, tipo: v }))} />
              <SelectorQuien value={formCuota.quien} onChange={v => setFormCuota(p => ({ ...p, quien: v }))}
                opciones={opcionesQuien} esMeDeben={formCuota.tipo === 'medeben'} />
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <Etiqueta>Icono</Etiqueta>
                  <input className="ff-input text-center text-xl" maxLength={8}
                    value={formCuota.emoji} onChange={e => setFormCuota(p => ({ ...p, emoji: e.target.value }))} />
                </div>
                <div className="col-span-3">
                  <Etiqueta>Nombre</Etiqueta>
                  <input className="ff-input" required placeholder="Ej: Klarna batidora"
                    value={formCuota.nombre} onChange={e => setFormCuota(p => ({ ...p, nombre: e.target.value }))} />
                </div>
              </div>
              <CategoriaToggle value={formCuota.categoria} onChange={v => setFormCuota(p => ({ ...p, categoria: v }))} />
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Etiqueta>Importe de cada pago</Etiqueta>
                  <input className="ff-input" type="number" min="0" step="0.01" placeholder="0.00" required
                    value={formCuota.monto} onChange={e => setFormCuota(p => ({ ...p, monto: e.target.value }))} />
                </div>
                <div>
                  <Etiqueta>Día de pago</Etiqueta>
                  <input className="ff-input" type="number" min="1" max="31" placeholder="Ej: 1" required
                    value={formCuota.dia_pago} onChange={e => setFormCuota(p => ({ ...p, dia_pago: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Etiqueta info="Déjalo vacío si es un solo pago.">¿Cuántos pagos?</Etiqueta>
                  <input className="ff-input" type="number" min="1" step="1" placeholder="Ej: 3" autoComplete="off"
                    value={formCuota.num_cuotas} onChange={e => setFormCuota(p => ({ ...p, num_cuotas: e.target.value }))} />
                </div>
                <div>
                  <Etiqueta>Primer pago</Etiqueta>
                  <DatePicker
                    value={formCuota.fecha_primer_pago}
                    onChange={date => setFormCuota(p => ({ ...p, fecha_primer_pago: date }))}
                    placeholder="Fecha"
                  />
                </div>
              </div>
              {parseInt(formCuota.num_cuotas) > 0 && parseFloat(formCuota.monto) > 0 && (
                <div className="px-3 py-2 rounded-xl text-[12px]"
                  style={{ background: 'color-mix(in srgb, var(--accent-terra) 8%, transparent)', color: 'var(--text-secondary)' }}>
                  <b>{parseInt(formCuota.num_cuotas)} pagos de {formatCurrency(parseFloat(formCuota.monto))}</b> · total <b>{formatCurrency(parseFloat(formCuota.monto) * parseInt(formCuota.num_cuotas))}</b>
                </div>
              )}
              {!editandoId && bloqueYaPagado('cuota', formCuota, setFormCuota)}
              <MasOpciones>
                <CamposExtra form={formCuota} setForm={setFormCuota} colors={themeColors} />
              </MasOpciones>
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-6">
          <button type="button"
            onClick={() => { setModalDeuda(false); setEditandoId(null) }}
            className="ff-btn-ghost flex-1">Cancelar</button>
          <button onClick={handleSaveDeuda} disabled={saving}
            className="ff-btn-primary flex-1 flex items-center justify-center gap-2">
            {saving && <Loader2 size={14} className="animate-spin" />}
            {saving ? 'Guardando...' : editandoId ? 'Guardar' : 'Crear'}
          </button>
        </div>
      </Modal>

      {/* ── MODAL MOVIMIENTO ── */}
      {(() => {
        const deudaModal = deudas.find(d => d.id === (modalMov || editandoMov?.deuda_id))
        const esMeDebenModal = deudaModal?.tipo === 'medeben'
        const labelCargo = esMeDebenModal ? 'Presté más' : 'Añadir deuda'
        const labelPago = esMeDebenModal ? 'Me pagó' : 'Pagué'
        const titleModal = editandoMov
          ? 'Editar movimiento'
          : formMov.tipo === 'pago'
            ? (esMeDebenModal ? 'Apuntar un cobro' : 'Apuntar un pago')
            : (esMeDebenModal ? 'Prestar más dinero' : 'Añadir más deuda')
        const placeholderDesc = formMov.tipo === 'pago'
          ? (esMeDebenModal ? 'Ej: Me devolvió julio...' : 'Ej: Pago mensual')
          : (esMeDebenModal ? 'Ej: Nuevo préstamo salud...' : 'Ej: Compra supermercado...')
        const colorBoton = formMov.tipo === 'pago'
          ? 'var(--accent-green)'
          : (esMeDebenModal ? 'var(--accent-blue)' : 'var(--accent-rose)')
        const labelConfirmar = saving
          ? 'Guardando...'
          : editandoMov
            ? 'Guardar cambios'
            : formMov.tipo === 'pago'
              ? (esMeDebenModal ? 'Guardar cobro' : 'Guardar pago')
              : (esMeDebenModal ? 'Guardar préstamo' : 'Añadir')
        return (
          <Modal
            open={!!modalMov || !!editandoMov}
            onClose={() => {
              setModalMov(null)
              setEditandoMov(null)
              setFormMov({ tipo: 'cargo', descripcion: '', monto: '', fecha: fechaHoy() })
            }}
            title={titleModal}>
            <form onSubmit={editandoMov ? handleEditMov : handleAddMov} className="space-y-4">
              {!editandoMov && (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl" style={{ background: 'var(--bg-secondary)' }}>
                  {[{ v: 'cargo', l: labelCargo }, { v: 'pago', l: labelPago }].map(t => (
                    <button type="button" key={t.v}
                      onClick={() => setFormMov(p => ({ ...p, tipo: t.v }))}
                      className="py-2.5 rounded-xl text-[13px] font-semibold transition-all"
                      style={{
                        background: formMov.tipo === t.v ? 'var(--bg-card)' : 'transparent',
                        color: formMov.tipo === t.v ? 'var(--text-primary)' : 'var(--text-muted)',
                        boxShadow: formMov.tipo === t.v ? 'var(--shadow-sm)' : 'none',
                      }}>
                      {t.l}
                    </button>
                  ))}
                </div>
              )}
              {!editandoMov && formMov.tipo === 'cargo' && (
                <p className="text-[12px] px-1" style={{ color: 'var(--text-muted)' }}>
                  {esMeDebenModal
                    ? 'Le prestaste más dinero: se suma a lo que te debe.'
                    : 'Una compra nueva o un recargo: se suma a lo que debes.'}
                </p>
              )}
              {editandoMov && (
                <div className="px-3 py-2 rounded-xl text-[12px] font-semibold"
                  style={{
                    background: editandoMov.tipo === 'pago'
                      ? 'color-mix(in srgb, var(--accent-green) 8%, transparent)'
                      : 'color-mix(in srgb, var(--accent-rose) 8%, transparent)',
                    color: editandoMov.tipo === 'pago' ? 'var(--accent-green)' : 'var(--accent-rose)',
                  }}>
                  {editandoMov.tipo === 'pago' ? labelPago : labelCargo}
                </div>
              )}
              <div>
                <label className="ff-label">¿Qué es?</label>
                <input className="ff-input" required
                  placeholder={placeholderDesc}
                  value={formMov.descripcion}
                  onChange={e => setFormMov(p => ({ ...p, descripcion: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="ff-label">Importe</label>
                  <input className="ff-input text-lg font-semibold" type="number" step="0.01" placeholder="0.00" required
                    value={formMov.monto}
                    onChange={e => setFormMov(p => ({ ...p, monto: e.target.value }))} />
                </div>
                <div>
                  <label className="ff-label">Fecha</label>
                  {/* 🔴 FIX: DatePicker recibe date (string), no evento */}
                  <DatePicker
                    value={formMov.fecha}
                    onChange={date => setFormMov(p => ({ ...p, fecha: date }))}
                    placeholder="Fecha"
                  />
                </div>
              </div>
              {!editandoMov && formMov.tipo === 'pago' && (
                <div className="p-3 rounded-2xl space-y-2" style={{ background: 'var(--bg-secondary)' }}>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input type="checkbox" className="mt-0.5"
                      checked={!!formMov.previo}
                      onChange={e => {
                        const checked = e.target.checked
                        setFormMov(p => ({
                          ...p,
                          previo: checked,
                          descripcion: checked ? 'Abono previo (antes de usar la app)' : p.descripcion,
                          cuotasCubre: p.cuotasCubre ?? (deudaModal?.cuota > 0 ? String(Math.floor((parseFloat(p.monto) || 0) / deudaModal.cuota)) : '0'),
                        }))
                      }} />
                    <span>
                      <span className="flex items-center text-[12px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                        Lo pagué antes de usar la app
                        <InfoTip>Se descuenta de lo que debes, pero no cuenta como gasto (ese dinero salió antes de usar la app).</InfoTip>
                      </span>
                    </span>
                  </label>
                  {formMov.previo && deudaModal?.plazo_meses > 0 && (
                    <div>
                      <label className="ff-label">¿Cuántas cuotas eran?</label>
                      <input className="ff-input" type="number" min="0" max={deudaModal.plazo_meses}
                        value={formMov.cuotasCubre ?? ''}
                        onChange={e => setFormMov(p => ({ ...p, cuotasCubre: e.target.value }))} />
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-3 pt-6">
                <button type="button"
                  onClick={() => {
                    setModalMov(null)
                    setEditandoMov(null)
                    setFormMov({ tipo: 'cargo', descripcion: '', monto: '', fecha: fechaHoy() })
                  }}
                  className="ff-btn-ghost flex-1">
                  Cancelar
                </button>
                <button type="submit" disabled={saving}
                  className="ff-btn-primary flex-1 flex items-center justify-center gap-2"
                  style={{ background: colorBoton }}>
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  {labelConfirmar}
                </button>
              </div>
            </form>
          </Modal>
        )
      })()}
      <ConfirmDialog {...confirmProps} />
    </AppShell>
  )
}

// ── Componentes reutilizables ─────────────────────────────────────────────────

function CategoriaToggle({ value, onChange }) {
  return (
    <div>
    <Etiqueta className="mb-2" info="Para tu presupuesto. Básicos: lo necesario (casa, coche para trabajar, salud…). Estilo de vida: caprichos y ocio.">¿Qué tipo de gasto es?</Etiqueta>
    <div className="grid grid-cols-2 gap-2">
      {[{ v: 'deseo', l: 'Estilo de vida' }, { v: 'basicos', l: 'Básicos' }].map(c => (
        <button type="button" key={c.v} onClick={() => onChange(c.v)}
          className="py-2.5 rounded-xl text-[11px] font-semibold uppercase transition-all"
          style={{
            background: value === c.v ? 'color-mix(in srgb, var(--accent-green) 10%, transparent)' : 'var(--bg-secondary)',
            color: value === c.v ? 'var(--accent-green)' : 'var(--text-muted)',
            border: `1px solid ${value === c.v ? 'color-mix(in srgb, var(--accent-green) 30%, transparent)' : 'var(--border-glass)'}`,
          }}>
          {c.l}
        </button>
      ))}
    </div>
    </div>
  )
}

/** Nota, WhatsApp y color: van dentro de «Más opciones» */
function CamposExtra({ form, setForm, colors }) {
  return (
    <>
      <div>
        <Etiqueta>Nota (opcional)</Etiqueta>
        <input className="ff-input" placeholder="Ej: lo que acordamos, detalles…"
          value={form.descripcion || ''} onChange={e => setForm(p => ({ ...p, descripcion: e.target.value }))} />
      </div>
      <div>
        <Etiqueta info="Para mandar un mensaje con un toque desde la deuda. Escribe el número con el prefijo del país y sin «+» (ej: 34 para España, 57 para Colombia).">WhatsApp (opcional)</Etiqueta>
        <input className="ff-input" type="tel" placeholder="Ej: 34600123456"
          value={form.telefono || ''} onChange={e => setForm(p => ({ ...p, telefono: e.target.value }))} />
      </div>
      <ColorPicker value={form.color} colors={colors} onChange={c => setForm(p => ({ ...p, color: c }))} />
    </>
  )
}

/** ¿La letra del mes en curso está pagada? (para el indicador de estado) */
function pagadaEsteMesLetra(d, movs) {
  const now = new Date()
  return letraCubierta(d, movs, now.getMonth() + 1, now.getFullYear())
}

/** Selector "¿Quién paga? / ¿A quién se le cobra?" — solo si el hogar tiene varios miembros */
function SelectorQuien({ value, onChange, opciones, esMeDeben }) {
  if (!opciones || opciones.length <= 1) return null
  const actual = value || 'Ambos'
  return (
    <div>
      <label className="ff-label mb-1.5 block">{esMeDeben ? '¿Quién lo cobra?' : '¿Quién paga esta deuda?'}</label>
      <div className="flex gap-1.5 flex-wrap">
        {opciones.map(o => (
          <button key={o.id} type="button" onClick={() => onChange(o.id)}
            className="px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all"
            style={{
              background: actual === o.id ? 'color-mix(in srgb, var(--accent-blue) 14%, transparent)' : 'var(--bg-secondary)',
              color: actual === o.id ? 'var(--accent-blue)' : 'var(--text-muted)',
              border: `1px solid ${actual === o.id ? 'color-mix(in srgb, var(--accent-blue) 35%, transparent)' : 'var(--border-glass)'}`,
            }}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}
