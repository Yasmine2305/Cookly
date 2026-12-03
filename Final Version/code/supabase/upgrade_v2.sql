-- Cookly v2 — advanced features (run AFTER schema.sql; safe to run again).
-- Supabase → SQL Editor → paste this file → Run.
--   • nutrition + allergens per ingredient        (budget planner, nutrition card, diet filters)
--   • expiry dates + barcode on fridge items       (anti-waste)
--   • waste log ("food saved" score)               (anti-waste)
--   • souk prices reported by the community        (Tunisian pack)
--   • 3 more Tunisian recipes + demo data for Karim

-- ---------- 1. ingredients: nutrition (per 100 g), grams per piece, diet tags, shelf life ----------
alter table public.ingredients add column if not exists kcal numeric not null default 0;
alter table public.ingredients add column if not exists protein numeric not null default 0;
alter table public.ingredients add column if not exists carbs numeric not null default 0;
alter table public.ingredients add column if not exists fat numeric not null default 0;
alter table public.ingredients add column if not exists unit_g numeric not null default 100;   -- grams in "1 piece / 1 slice / 1 clove…"
alter table public.ingredients add column if not exists tags text[] not null default '{}';      -- meat, fish, gluten, dairy, egg, nuts
alter table public.ingredients add column if not exists shelf_days int not null default 14;    -- typical life once bought
alter table public.ingredients add column if not exists pack_kg numeric not null default 0.5;  -- weight of the pack (food-saved kg)

insert into public.ingredients (key, name, color, aisle, price, pack) values
  ('frik', 'Frik (green wheat)', '#B9A15A', 'Grocery', 3.2, '500 g'),
  ('lamb', 'Lamb', '#A0412D', 'Butcher', 38, '1 kg'),
  ('potato', 'Potato', '#D8B26E', 'Vegetables', 1.1, '1 kg'),
  ('zucchini', 'Zucchini', '#6A9A3A', 'Vegetables', 1.6, '1 kg'),
  ('tomato paste', 'Tomato paste', '#C4301F', 'Grocery', 1.9, '1 can')
on conflict (key) do nothing;

update public.ingredients i set kcal = v.kcal, protein = v.p, carbs = v.c, fat = v.f, unit_g = v.ug, tags = v.tags, shelf_days = v.life, pack_kg = v.kg
from (values
  ('chickpeas',    364, 19,   61,   6,    100, '{}'::text[],        365, 0.4),
  ('bread',        265, 9,    49,   3.2,  30,  '{gluten}',          3,   0.25),
  ('garlic',       149, 6.4,  33,   0.5,  5,   '{}',                30,  0.05),
  ('cumin',        375, 18,   44,   22,   2,   '{}',                365, 0.05),
  ('harissa',      70,  3,    10,   3,    15,  '{}',                60,  0.2),
  ('olive oil',    884, 0,    0,    100,  13,  '{}',                365, 0.5),
  ('eggs',         143, 12.6, 0.7,  9.5,  55,  '{egg}',             21,  0.35),
  ('lemon',        29,  1.1,  9,    0.3,  100, '{}',                14,  0.2),
  ('tomato',       18,  0.9,  3.9,  0.2,  120, '{}',                7,   1),
  ('pepper',       20,  0.9,  4.6,  0.2,  120, '{}',                7,   0.5),
  ('merguez',      300, 15,   2,    26,   50,  '{meat}',            4,   0.3),
  ('lentils',      352, 24,   63,   1,    100, '{}',                365, 0.5),
  ('onion',        40,  1.1,  9,    0.1,  110, '{}',                30,  1),
  ('carrot',       41,  0.9,  10,   0.2,  70,  '{}',                21,  1),
  ('malsouka',     300, 8,    60,   3,    15,  '{gluten}',          10,  0.15),
  ('tuna',         130, 26,   0,    3,    120, '{fish}',            365, 0.16),
  ('parsley',      36,  3,    6,    0.8,  50,  '{}',                5,   0.05),
  ('capers',       23,  2.4,  4.9,  0.9,  9,   '{}',                180, 0.1),
  ('pasta',        371, 13,   75,   1.5,  100, '{gluten}',          365, 0.5),
  ('cheese',       400, 25,   1.3,  33,   7,   '{dairy}',           21,  0.1),
  ('couscous',     376, 12.8, 77,   0.6,  100, '{gluten}',          365, 1),
  ('fish',         117, 19,   0,    4,    200, '{fish}',            2,   0.5),
  ('pumpkin',      26,  1,    6.5,  0.1,  100, '{}',                10,  0.5),
  ('semolina',     360, 12.7, 73,   1,    100, '{gluten}',          365, 1),
  ('dates',        280, 2.5,  75,   0.4,  100, '{}',                90,  0.5),
  ('honey',        304, 0.3,  82,   0,    21,  '{}',                730, 0.25),
  ('salt',         0,   0,    0,    0,    5,   '{}',                3650, 1),
  ('milk',         64,  3.3,  4.8,  3.6,  100, '{dairy}',           5,   1),
  ('frik',         350, 13,   72,   2.5,  100, '{gluten}',          365, 0.5),
  ('lamb',         282, 25,   0,    20,   150, '{meat}',            3,   1),
  ('potato',       77,  2,    17,   0.1,  170, '{}',                30,  1),
  ('zucchini',     17,  1.2,  3.1,  0.3,  200, '{}',                7,   1),
  ('tomato paste', 82,  4.3,  19,   0.5,  15,  '{}',                30,  0.2)
) as v(key, kcal, p, c, f, ug, tags, life, kg)
where i.key = v.key;

-- ---------- 2. fridge: expiry date, scanned barcode / product name ----------
alter table public.fridge_items add column if not exists expires_on date;
alter table public.fridge_items add column if not exists barcode text;
alter table public.fridge_items add column if not exists product text;

-- ---------- 3. anti-waste log: what left the fridge, eaten or thrown ----------
create table if not exists public.waste_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  ingredient_id bigint references public.ingredients(id) on delete set null,
  name text not null,
  outcome text not null check (outcome in ('USED','WASTED')),
  value numeric not null default 0,   -- TND
  kg numeric not null default 0,
  at timestamptz not null default now()
);
create index if not exists waste_log_user_at on public.waste_log(user_id, at);
alter table public.waste_log enable row level security;
drop policy if exists "own waste log" on public.waste_log;
create policy "own waste log" on public.waste_log for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- 4. souk prices reported by members (price of the ingredient's usual pack) ----------
create table if not exists public.souk_prices (
  id bigint generated always as identity primary key,
  ingredient_id bigint not null references public.ingredients(id) on delete cascade,
  market text not null check (length(trim(market)) > 1),
  price numeric not null check (price > 0 and price < 1000),
  user_id uuid references public.profiles(id) on delete set null,
  reported_at timestamptz not null default now()
);
create index if not exists souk_prices_ing on public.souk_prices(ingredient_id, reported_at desc);
alter table public.souk_prices enable row level security;
drop policy if exists "souk prices readable" on public.souk_prices;
drop policy if exists "report a price" on public.souk_prices;
drop policy if exists "delete my report" on public.souk_prices;
create policy "souk prices readable" on public.souk_prices for select using (true);
create policy "report a price" on public.souk_prices for insert to authenticated with check (user_id = auth.uid());
create policy "delete my report" on public.souk_prices for delete using (user_id = auth.uid());

-- live price = median of the last 30 days of reports, else the reference price
create or replace view public.ingredient_prices with (security_invoker = on) as
select i.id as ingredient_id, i.key, i.name, i.pack, i.aisle, i.color, i.price as ref_price,
  (select percentile_cont(0.5) within group (order by s.price) from public.souk_prices s
     where s.ingredient_id = i.id and s.reported_at > now() - interval '30 days') as live_price,
  (select count(*) from public.souk_prices s where s.ingredient_id = i.id and s.reported_at > now() - interval '30 days')::int as n_reports,
  (select max(s.reported_at) from public.souk_prices s where s.ingredient_id = i.id) as last_report_at,
  (select s.market from public.souk_prices s where s.ingredient_id = i.id order by s.reported_at desc limit 1) as last_market
from public.ingredients i;

-- ---------- 5. expiry alerts are notifications too ----------
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('NEW_COMMENT','NEW_RATING','NEW_FOLLOWER','STEP_TIMER','SHOPPING_REMINDER','EXPIRY_ALERT'));

-- ---------- 6. three more Tunisian recipes (budget, Ramadan, vegetarian) ----------
do $$
declare
  u_amel uuid := (select id from public.profiles where username = 'amel.k');
  u_ameni uuid := (select id from public.profiles where username = 'ameni.k');
  u_yasmine uuid := (select id from public.profiles where username = 'yasmine.s');
  r bigint;
  ing text;
begin
  if u_amel is null then raise notice 'Run schema.sql first'; return; end if;

  if not exists (select 1 from public.recipes where title = 'Chorba frik') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
    values (u_ameni, (select id from public.categories where name = 'Tunisian'), 'Chorba frik', 'The soup that opens every Ramadan iftar: green wheat, lamb, tomato and a squeeze of lemon.', 'Kairouan', 50, 4, 'MEDIUM', 'PUBLIC', true, 3.4, 'lentil', 'harissa', 4.9, 88, now() - interval '20 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('lamb', 'Lamb (shoulder, diced)', 250, 'g', 1), ('frik', 'Frik', 120, 'g', 2), ('onion', 'Onion', 1, '', 3),
      ('tomato paste', 'Tomato paste', 2, 'tbsp', 4), ('chickpeas', 'Chickpeas (soaked)', 60, 'g', 5), ('olive oil', 'Olive oil', 3, 'tbsp', 6),
      ('parsley', 'Parsley', 1, 'bunch', 7), ('lemon', 'Lemon', 1, '', 8), ('salt', 'Salt', 1, 'tsp', 9)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Brown the lamb and chopped onion in the olive oil.', 360),
      (r, 2, 'Stir in the tomato paste, then add 1.5 L of water and the chickpeas. Simmer.', 1200),
      (r, 3, 'Rain in the frik while stirring and cook until creamy.', 900),
      (r, 4, 'Finish with chopped parsley and serve with lemon.', 0);
    insert into public.family_stories (recipe_id, cook_name, story, region)
    values (r, 'Mama Habiba', '“The whole street smelled of chorba ten minutes before the adhan. We broke the fast with a date, then this bowl.”', 'Kairouan');
  end if;

  if not exists (select 1 from public.recipes where title = 'Kafteji') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
    values (u_yasmine, (select id from public.categories where name = 'Budget'), 'Kafteji', 'Tunis street food: fried potatoes, pumpkin and peppers chopped with eggs and harissa.', 'Tunis', 35, 2, 'EASY', 'PUBLIC', false, 2.4, 'mechouia', 'saff', 4.6, 54, now() - interval '6 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('potato', 'Potatoes', 2, '', 1), ('pumpkin', 'Pumpkin', 200, 'g', 2), ('pepper', 'Green peppers', 2, '', 3),
      ('tomato', 'Tomato', 1, '', 4), ('eggs', 'Eggs', 2, '', 5), ('harissa', 'Harissa', 1, 'tbsp', 6),
      ('olive oil', 'Olive oil', 4, 'tbsp', 7), ('garlic', 'Garlic', 2, 'cloves', 8)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Fry the diced potatoes, pumpkin and peppers until golden.', 900),
      (r, 2, 'Fry the eggs whole, then the tomato and garlic.', 300),
      (r, 3, 'Chop everything together on a board with the harissa. Serve with bread.', 0);
  end if;

  if not exists (select 1 from public.recipes where title = 'Vegetable couscous') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
    values (u_amel, (select id from public.categories where name = 'Vegetarian'), 'Vegetable couscous', 'A generous Friday couscous without meat: carrots, zucchini, pumpkin and chickpeas in a red broth.', 'Sfax', 60, 4, 'MEDIUM', 'PUBLIC', false, 2.1, 'couscous', 'olive', 4.7, 61, now() - interval '3 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('couscous', 'Couscous', 400, 'g', 1), ('carrot', 'Carrots', 3, '', 2), ('zucchini', 'Zucchini', 2, '', 3),
      ('pumpkin', 'Pumpkin', 300, 'g', 4), ('chickpeas', 'Chickpeas (soaked)', 100, 'g', 5), ('onion', 'Onion', 1, '', 6),
      ('tomato paste', 'Tomato paste', 2, 'tbsp', 7), ('harissa', 'Harissa', 1, 'tbsp', 8), ('olive oil', 'Olive oil', 4, 'tbsp', 9)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Fry the onion with tomato paste and harissa in the oil, add 1.5 L water and the chickpeas.', 900),
      (r, 2, 'Add the carrots, then the pumpkin and zucchini; simmer while you steam the couscous.', 1500),
      (r, 3, 'Moisten the couscous with broth, top with the vegetables and serve.', 0);
  end if;
end $$;

-- ---------- 7. demo data: souk prices, Karim's fridge dates, food-saved history ----------
do $$
declare
  karim uuid := (select id from public.profiles where username = 'karim.cooks');
  seeders uuid[] := array(select id from public.profiles where username in ('amel.k','yasmine.s','ahmed.e','mohamed.k','ameni.k'));
  m text[] := array['Marché central de Tunis','Souk Ariana','Marché Ennasr','Marché de Sfax','Souk El Ghazela'];
  i record;
  k int;
begin
  if karim is null then return; end if;

  if not exists (select 1 from public.souk_prices) then
    for i in select id, price from public.ingredients where key <> 'salt' loop
      for k in 1..3 loop
        insert into public.souk_prices (ingredient_id, market, price, user_id, reported_at)
        values (i.id, m[1 + ((i.id::int + k) % 5)], round((i.price * (0.82 + random() * 0.3))::numeric, 2),
                seeders[1 + ((i.id::int * k) % greatest(array_length(seeders, 1), 1))], now() - make_interval(hours => (k * 31 + (i.id % 7)::int * 5)));
      end loop;
    end loop;
  end if;

  update public.fridge_items f set expires_on = current_date + v.d
  from (values ('tomato', 1), ('bread', 2), ('eggs', 9), ('lemon', 6), ('onion', 18), ('garlic', 24), ('pasta', 200), ('harissa', 45), ('olive oil', 300), ('cumin', 280)) as v(k, d)
  join public.ingredients ing on ing.key = v.k
  where f.user_id = karim and f.ingredient_id = ing.id and f.expires_on is null;

  if not exists (select 1 from public.waste_log where user_id = karim) then
    insert into public.waste_log (user_id, ingredient_id, name, outcome, value, kg, at)
    select karim, ing.id, ing.name, v.o, ing.price, ing.pack_kg, date_trunc('month', now()) + v.d * interval '1 day' + interval '19 hours'
    from (values ('tomato', 'USED', 1), ('milk', 'USED', 2), ('parsley', 'WASTED', 3), ('bread', 'USED', 4), ('pepper', 'USED', 6),
                 ('carrot', 'USED', 8), ('eggs', 'USED', 9), ('lemon', 'USED', 11), ('cheese', 'WASTED', 12), ('chickpeas', 'USED', 14)) as v(k, o, d)
    join public.ingredients ing on ing.key = v.k
    where date_trunc('month', now()) + v.d * interval '1 day' < now();
  end if;
end $$;

-- give the app (anon / signed-in roles) access to the v2 tables
grant select on public.souk_prices, public.ingredient_prices to anon, authenticated;
grant insert, delete on public.souk_prices to authenticated;
grant select, insert, update, delete on public.waste_log to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- done ✔  Check: Table Editor → souk_prices has rows, recipes lists 11 recipes.
