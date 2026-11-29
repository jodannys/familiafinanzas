// Guardado tolerante a migraciones pendientes.
//
// Si la base de datos todavía no tiene una columna nueva (migración sin aplicar),
// Supabase responde: "Could not find the 'dia_corte' column of 'deudas' in the schema cache".
// En ese caso quitamos esa columna del payload y reintentamos, siempre que sea opcional.
// Así la app sigue funcionando y solo se pierde el dato nuevo hasta aplicar la migración.

const RE_COLUMNA = /the '([^']+)' column/i

/**
 * @param {(payload: object) => Promise<{data, error}>} op  - operación de Supabase (insert/update)
 * @param {object} payload
 * @param {string[]} opcionales - columnas que se pueden omitir si no existen
 * @returns {Promise<{data, error, omitidas: string[]}>}
 */
export async function guardarTolerante(op, payload, opcionales = []) {
  let p = { ...payload }
  const omitidas = []
  for (let i = 0; i < 12; i++) {
    const res = await op(p)
    const col = res.error ? (res.error.message || '').match(RE_COLUMNA)?.[1] : null
    if (col && opcionales.includes(col) && col in p) {
      delete p[col]
      omitidas.push(col)
      continue
    }
    if (omitidas.length) console.warn('[guardarTolerante] Migración pendiente, columnas omitidas:', omitidas)
    return { ...res, omitidas }
  }
  return { data: null, error: { message: 'No se pudo guardar' }, omitidas }
}
