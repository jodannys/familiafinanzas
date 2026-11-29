-- Responsable de cada deuda (quién la paga o a quién se le cobra).
-- Guarda el nombre del miembro del hogar (como movimientos.quien) o 'Ambos'.
ALTER TABLE public.deudas
  ADD COLUMN IF NOT EXISTS quien text NULL;
