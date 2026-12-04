-- ALASKA STORE: initial catalog
-- Run once in Supabase SQL Editor.
-- Existing products are left untouched if the table already contains rows.

insert into public.products
  (name, category, price, old_price, image, tag, description, sizes, colors, active)
select seed.name, seed.category, seed.price, seed.old_price, seed.image, seed.tag,
       seed.description, seed.sizes, seed.colors, true
from (values
  ('ALASKA OVERSIZE HOODIE', 'Худи', 6990, 8990,
   'https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=900&q=85', 'BESTSELLER',
   'Объёмное худи в стиле ALASKA. Универсальная модель для повседневных образов.',
   array['S','M','L','XL']::text[], array['Чёрный','Серый']::text[]),
  ('CORE HEAVY T-SHIRT', 'Футболки', 3290, null,
   'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=900&q=85', 'NEW',
   'Базовая футболка свободного кроя. Минимализм и комфорт на каждый день.',
   array['S','M','L','XL']::text[], array['Белый','Чёрный']::text[]),
  ('URBAN CARGO PANTS', 'Брюки', 5990, null,
   'https://images.unsplash.com/photo-1517438476312-10d79c077509?w=900&q=85', null,
   'Брюки карго с утилитарным характером и свободной посадкой.',
   array['S','M','L','XL']::text[], array['Чёрный','Хаки']::text[]),
  ('ALASKA ZIP JACKET', 'Верхняя одежда', 8990, null,
   'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=900&q=85', 'LIMITED',
   'Куртка на молнии для городских образов и прохладной погоды.',
   array['S','M','L','XL']::text[], array['Чёрный','Серый']::text[]),
  ('ESSENTIAL SWEATPANTS', 'Брюки', 4990, null,
   'https://images.unsplash.com/photo-1506629905607-d9a9d5c9b4a5?w=900&q=85', null,
   'Комфортные спортивные брюки лаконичного дизайна.',
   array['S','M','L','XL']::text[], array['Чёрный','Серый']::text[]),
  ('ALASKA STREET CAP', 'Аксессуары', 2490, null,
   'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=900&q=85', null,
   'Универсальная кепка, завершающая повседневный streetwear-образ.',
   array['ONE SIZE']::text[], array['Чёрный','Белый']::text[]),
  ('GRAPHIC OVERSIZE TEE', 'Футболки', 3790, null,
   'https://images.unsplash.com/photo-1503341504253-dff4815485f1?w=900&q=85', null,
   'Футболка свободного кроя с акцентом на индивидуальный стиль.',
   array['S','M','L','XL']::text[], array['Белый','Чёрный']::text[]),
  ('TECHNICAL PUFFER', 'Верхняя одежда', 12990, null,
   'https://images.unsplash.com/photo-1544923246-77307dd654cb?w=900&q=85', 'NEW',
   'Объёмная верхняя одежда в современном городском стиле.',
   array['S','M','L','XL']::text[], array['Чёрный','Серый']::text[])
) as seed(name, category, price, old_price, image, tag, description, sizes, colors)
where not exists (select 1 from public.products);
