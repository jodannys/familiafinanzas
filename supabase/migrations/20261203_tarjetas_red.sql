-- Marca (red) de la tarjeta en "Mis Tarjetas": visa, mastercard, amex, maestro, discover, unionpay, jcb, diners
-- Vacío = sin marca. Solo se usa para mostrarla en la tarjeta.
ALTER TABLE public.perfiles_tarjetas
  ADD COLUMN IF NOT EXISTS red text;
