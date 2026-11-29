-- Préstamos con TIN / TAE (sistema francés, como los bancos y financieras: BBVA, Klarna...)
--   sistema_amortizacion: 'frances' → cuota fija con TIN; pendiente/monto incluyen intereses.
--                         NULL      → deudas antiguas (cálculo anterior, sin cambios).
--   tae:                  TAE del contrato (%) — informativa, incluye comisiones.
--   comision_apertura:    comisión de apertura pagada al formalizar (informativa).
ALTER TABLE public.deudas
  ADD COLUMN IF NOT EXISTS sistema_amortizacion text NULL,
  ADD COLUMN IF NOT EXISTS tae numeric NULL,
  ADD COLUMN IF NOT EXISTS comision_apertura numeric NULL;
