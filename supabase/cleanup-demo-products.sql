-- ALASKA STORE: remove the eight demo products added by the starter seed.
-- Run this once in Supabase SQL Editor.
-- Only the exact demo product names below are deleted.

delete from public.products
where name in (
  'ALASKA OVERSIZE HOODIE',
  'CORE HEAVY T-SHIRT',
  'URBAN CARGO PANTS',
  'ALASKA ZIP JACKET',
  'ESSENTIAL SWEATPANTS',
  'ALASKA STREET CAP',
  'GRAPHIC OVERSIZE TEE',
  'TECHNICAL PUFFER'
);
