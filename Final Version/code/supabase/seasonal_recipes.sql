-- Cookly — seasonal recipes: 10 Tunisian dishes built around the produce of each season
-- (shown on the "In season" screen). Photos are bundled in the app (assets/recipes/season-*.jpg).
-- Supabase → SQL Editor → paste → Run. Needs schema.sql + upgrade_v2.sql. Safe to run again.

-- ---------- 1. seasonal ingredients (nutrition per 100 g, piece weight, shelf life) ----------
insert into public.ingredients (key, name, color, aisle, price, pack) values
  ('fennel', 'Fennel', '#C9D98B', 'Vegetables', 1.5, '1 kg'),
  ('orange', 'Oranges', '#F28C1E', 'Fruits', 2.2, '1 kg'),
  ('orange blossom', 'Orange blossom water', '#F3EAD3', 'Grocery', 4, '1 bottle'),
  ('peas', 'Fresh peas', '#7CB342', 'Vegetables', 3, '1 kg'),
  ('strawberries', 'Strawberries', '#D7263D', 'Fruits', 5, '500 g'),
  ('figs', 'Figs', '#6B3A5B', 'Fruits', 6, '1 kg'),
  ('okra', 'Okra', '#5E8C31', 'Vegetables', 5, '500 g'),
  ('pomegranate', 'Pomegranates', '#B3202C', 'Fruits', 2.5, '1 kg'),
  ('deglet nour', 'Deglet Nour dates', '#8A5523', 'Fruits', 9, '1 kg'),
  ('almonds', 'Almonds', '#C8A27A', 'Grocery', 12, '250 g')
on conflict (key) do nothing;

update public.ingredients i set kcal = v.kcal, protein = v.p, carbs = v.c, fat = v.f, unit_g = v.ug, tags = v.tags, shelf_days = v.life, pack_kg = v.kg
from (values
  ('fennel',         31,  1.2, 7.3, 0.2, 230, '{}'::text[], 10,  1),
  ('orange',         47,  0.9, 12,  0.1, 150, '{}',         21,  1),
  ('orange blossom', 0,   0,   0,   0,   15,  '{}',         365, 0.25),
  ('peas',           81,  5.4, 14,  0.4, 100, '{}',         4,   1),
  ('strawberries',   32,  0.7, 7.7, 0.3, 12,  '{}',         3,   0.5),
  ('figs',           74,  0.8, 19,  0.3, 50,  '{}',         3,   1),
  ('okra',           33,  1.9, 7,   0.2, 12,  '{}',         4,   0.5),
  ('pomegranate',    83,  1.7, 19,  1.2, 250, '{}',         30,  1),
  ('deglet nour',    282, 2.5, 75,  0.4, 8,   '{}',         90,  1),
  ('almonds',        579, 21,  22,  50,  1.2, '{nuts}',     180, 0.25)
) as v(key, kcal, p, c, f, ug, tags, life, kg)
where i.key = v.key;

-- ---------- 2. the recipes, through the year (each one only if it is not there yet) ----------
do $$
declare
  r bigint;
begin
  if not exists (select 1 from public.profiles where username = 'ameni.k') then raise notice 'Run schema.sql first'; return; end if;

  -- Omek houria
  if not exists (select 1 from public.recipes where title = 'Omek houria') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'ameni.k'), (select id from public.categories where name = 'Vegetarian'),
      'Omek houria',
      'The spicy carrot salad of every Tunisian table: winter carrots boiled soft, mashed with garlic, caraway and harissa, topped with olives and egg.',
      'Tunis', 30, 4, 'EASY', 'PUBLIC', false, 1.2, 'mechouia', 'saff', 'cookly://photo/season-omek', 4.7, 38, now() - interval '4 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('carrot', 'Carrots', 6, '', 1),
      ('garlic', 'Garlic', 3, 'cloves', 2),
      ('caraway', 'Caraway (karouia)', 1, 'tsp', 3),
      ('harissa', 'Harissa', 1, 'tbsp', 4),
      ('olive oil', 'Olive oil', 3, 'tbsp', 5),
      ('lemon', 'Lemon (juice)', 1, '', 6),
      ('olives', 'Olives', 8, '', 7),
      ('eggs', 'Hard-boiled eggs', 2, '', 8),
      ('salt', 'Salt', 1, 'tsp', 9)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Peel the carrots and boil them in salted water until very soft.', 1200),
      (r, 2, 'Drain well and mash with a fork — keep a little texture.', 0),
      (r, 3, 'Pound the garlic with the caraway and salt, then stir in the harissa, olive oil and lemon juice.', 0),
      (r, 4, 'Mix with the carrots, taste, and spread on a plate.', 0),
      (r, 5, 'Top with olives and egg halves. Serve cold with bread.', 0);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'Mezyena barcha, exactly like at my aunt’s. The caraway is the secret.', now() - interval '2 days' from public.profiles where username = 'karim.cooks';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'karim.cooks' on conflict do nothing;
  end if;

  -- Fennel & orange salad
  if not exists (select 1 from public.recipes where title = 'Fennel & orange salad') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'yasmine.s'), (select id from public.categories where name = 'Vegetarian'),
      'Fennel & orange salad',
      'A fresh winter salad from Cap Bon: crunchy fennel and juicy maltaise oranges with olives, olive oil and a pinch of dried mint.',
      'Nabeul', 15, 4, 'EASY', 'PUBLIC', false, 1.5, 'mechouia', 'olive', 'cookly://photo/season-fennel', 4.5, 21, now() - interval '7 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('fennel', 'Fennel bulbs', 2, '', 1),
      ('orange', 'Oranges (maltaise)', 3, '', 2),
      ('olives', 'Black olives', 8, '', 3),
      ('olive oil', 'Olive oil', 2, 'tbsp', 4),
      ('lemon', 'Lemon (juice)', 0.5, '', 5),
      ('mint', 'Dried mint', 1, 'tsp', 6),
      ('salt', 'Salt', 0.5, 'tsp', 7)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Slice the fennel very thinly, keeping a few green fronds.', 0),
      (r, 2, 'Peel the oranges with a knife, removing all the white, and slice them into rounds.', 0),
      (r, 3, 'Arrange fennel and orange on a plate, add the olives.', 0),
      (r, 4, 'Dress with olive oil, lemon, salt and dried mint, then chill before serving.', 600);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'Refreshing after a heavy couscous. Maltaise oranges make all the difference.', now() - interval '2 days' from public.profiles where username = 'ahmed.e';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'ahmed.e' on conflict do nothing;
  end if;

  -- Jelbana
  if not exists (select 1 from public.recipes where title = 'Jelbana') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'amel.k'), (select id from public.categories where name = 'Tunisian'),
      'Jelbana',
      'The spring stew of fresh peas: lamb, peas, carrots and zucchini simmered in a light tomato sauce with caraway.',
      'Sfax', 60, 4, 'MEDIUM', 'PUBLIC', false, 3.6, 'lentil', 'olive', 'cookly://photo/season-jelbana', 4.6, 44, now() - interval '10 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('lamb', 'Lamb (diced)', 300, 'g', 1),
      ('peas', 'Fresh peas (shelled)', 500, 'g', 2),
      ('carrot', 'Carrots', 2, '', 3),
      ('zucchini', 'Zucchini', 1, '', 4),
      ('onion', 'Onion', 1, '', 5),
      ('tomato paste', 'Tomato paste', 2, 'tbsp', 6),
      ('garlic', 'Garlic', 2, 'cloves', 7),
      ('caraway', 'Caraway (karouia)', 1, 'tsp', 8),
      ('olive oil', 'Olive oil', 3, 'tbsp', 9),
      ('salt', 'Salt', 1, 'tsp', 10)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Brown the lamb and chopped onion in the olive oil.', 480),
      (r, 2, 'Add the tomato paste, crushed garlic, caraway, salt and 750 ml of water. Simmer.', 1500),
      (r, 3, 'Add the peas and sliced carrots and keep cooking.', 900),
      (r, 4, 'Add the zucchini in chunks and cook until everything is tender.', 600),
      (r, 5, 'Serve hot with fresh bread.', 0);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'Jelbana with the first peas of the season, nothing better 🌱', now() - interval '2 days' from public.profiles where username = 'yassine.m';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'yassine.m' on conflict do nothing;
  end if;

  -- Strawberries with orange blossom
  if not exists (select 1 from public.recipes where title = 'Strawberries with orange blossom') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'ahmed.e'), (select id from public.categories where name = 'Desserts'),
      'Strawberries with orange blossom',
      'The simplest spring dessert: Tunisian strawberries with sugar, orange juice and a few drops of orange blossom water.',
      'Nabeul', 10, 4, 'EASY', 'PUBLIC', false, 1.4, 'makroudh', 'harissa', 'cookly://photo/season-strawberries', 4.6, 17, now() - interval '13 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('strawberries', 'Strawberries', 500, 'g', 1),
      ('sugar', 'Sugar', 2, 'tbsp', 2),
      ('orange', 'Orange (juice)', 1, '', 3),
      ('orange blossom', 'Orange blossom water', 1, 'tbsp', 4)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Wash, hull and halve the strawberries.', 0),
      (r, 2, 'Sprinkle with sugar, pour over the orange juice and orange blossom water, and stir gently.', 0),
      (r, 3, 'Let them rest in the fridge so the juice comes out.', 1200);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'Ri7et er-rbi3 🌸 the smell of spring. Even better the next day.', now() - interval '2 days' from public.profiles where username = 'ameni.k';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'ameni.k' on conflict do nothing;
  end if;

  -- Ojja 3arbi
  if not exists (select 1 from public.recipes where title = 'Ojja 3arbi') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'mohamed.k'), (select id from public.categories where name = 'Quick'),
      'Ojja 3arbi',
      'Summer ojja: ripe tomatoes and peppers cooked down with garlic and harissa, eggs poached right in the pan.',
      'Sousse', 25, 2, 'EASY', 'PUBLIC', false, 2, 'mechouia', 'harissa', 'cookly://photo/season-ojja', 4.7, 52, now() - interval '16 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('tomato', 'Ripe tomatoes', 4, '', 1),
      ('pepper', 'Green peppers', 2, '', 2),
      ('garlic', 'Garlic', 3, 'cloves', 3),
      ('harissa', 'Harissa', 1, 'tbsp', 4),
      ('olive oil', 'Olive oil', 3, 'tbsp', 5),
      ('eggs', 'Eggs', 4, '', 6),
      ('parsley', 'Parsley', 0.5, 'bunch', 7),
      ('olives', 'Green olives', 6, '', 8),
      ('caraway', 'Caraway (karouia)', 0.5, 'tsp', 9),
      ('salt', 'Salt', 0.5, 'tsp', 10)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Fry the crushed garlic, harissa and caraway in the olive oil for a minute.', 120),
      (r, 2, 'Add the diced tomatoes and peppers and cook until thick.', 720),
      (r, 3, 'Make 4 wells, crack in the eggs, cover and cook until the whites are set.', 300),
      (r, 4, 'Scatter parsley and olives. Serve in the pan with bread.', 0);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'Student life saver. I add a merguez when I have one 😄', now() - interval '2 days' from public.profiles where username = 'karim.cooks';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'karim.cooks' on conflict do nothing;
  end if;

  -- Chakchouka
  if not exists (select 1 from public.recipes where title = 'Chakchouka') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'yassine.m'), (select id from public.categories where name = 'Tunisian'),
      'Chakchouka',
      'The summer classic: peppers, tomatoes and golden potatoes stewed in olive oil with harissa, finished with eggs.',
      'Sfax', 40, 4, 'EASY', 'PUBLIC', false, 2.2, 'mechouia', 'saff', 'cookly://photo/season-chakchouka', 4.6, 63, now() - interval '19 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('onion', 'Onions', 2, '', 1),
      ('pepper', 'Green peppers', 3, '', 2),
      ('tomato', 'Tomatoes', 4, '', 3),
      ('potato', 'Potatoes', 2, '', 4),
      ('garlic', 'Garlic', 3, 'cloves', 5),
      ('harissa', 'Harissa', 1, 'tbsp', 6),
      ('tomato paste', 'Tomato paste', 1, 'tbsp', 7),
      ('olive oil', 'Olive oil', 4, 'tbsp', 8),
      ('eggs', 'Eggs', 4, '', 9),
      ('olives', 'Olives', 8, '', 10),
      ('salt', 'Salt', 1, 'tsp', 11)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Fry the diced potatoes in olive oil until golden, then set aside.', 600),
      (r, 2, 'In the same pan, soften the sliced onions and peppers.', 480),
      (r, 3, 'Add garlic, harissa, tomato paste and diced tomatoes. Simmer until saucy.', 900),
      (r, 4, 'Put the potatoes back, break in the eggs, cover and cook until set.', 300),
      (r, 5, 'Top with olives and serve hot.', 0);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'Kima mta3 ommi. With the potatoes it’s a full meal.', now() - interval '2 days' from public.profiles where username = 'amel.k';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'amel.k' on conflict do nothing;
  end if;

  -- Fig jam
  if not exists (select 1 from public.recipes where title = 'Fig jam') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'ameni.k'), (select id from public.categories where name = 'Breakfast'),
      'Fig jam',
      'Late-summer figs cooked slowly with sugar and lemon — the jar every Tunisian grandmother keeps for winter breakfasts.',
      'Djebba, Béja', 75, 10, 'EASY', 'PUBLIC', false, 1.2, 'makroudh', 'sand', 'cookly://photo/season-figjam', 4.8, 29, now() - interval '22 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('figs', 'Ripe figs', 1, 'kg', 1),
      ('sugar', 'Sugar', 500, 'g', 2),
      ('lemon', 'Lemon (juice)', 1, '', 3)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Quarter the figs and mix them with the sugar and lemon juice. Let them release their juice.', 3600),
      (r, 2, 'Cook on low heat, stirring often, until thick and glossy.', 2400),
      (r, 3, 'Test a drop on a cold plate: it should set.', 0),
      (r, 4, 'Fill clean hot jars, close them and turn them upside down to cool.', 0);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'Made 5 jars, gone in 2 weeks. Perfect with bsissa in the morning.', now() - interval '2 days' from public.profiles where username = 'yasmine.s';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'yasmine.s' on conflict do nothing;
  end if;

  -- Marka gnaouia
  if not exists (select 1 from public.recipes where title = 'Marka gnaouia') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'amel.k'), (select id from public.categories where name = 'Tunisian'),
      'Marka gnaouia',
      'The okra stew of late summer: beef and young okra slowly cooked in a red sauce with coriander seeds.',
      'Sfax', 90, 4, 'MEDIUM', 'PUBLIC', false, 4.8, 'lentil', 'harissa', 'cookly://photo/season-gnaouia', 4.5, 36, now() - interval '25 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('beef', 'Beef (cubes)', 500, 'g', 1),
      ('okra', 'Young okra', 500, 'g', 2),
      ('onion', 'Onion', 1, '', 3),
      ('tomato paste', 'Tomato paste', 2, 'tbsp', 4),
      ('garlic', 'Garlic', 3, 'cloves', 5),
      ('olive oil', 'Olive oil', 4, 'tbsp', 6),
      ('harissa', 'Harissa', 1, 'tsp', 7),
      ('lemon', 'Lemon', 1, '', 8),
      ('coriander seeds', 'Ground coriander (tabel)', 1, 'tsp', 9),
      ('salt', 'Salt', 1, 'tsp', 10)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Trim the okra tops and soak them in water with lemon juice — this keeps them from getting slimy.', 600),
      (r, 2, 'Brown the beef and chopped onion in the olive oil.', 480),
      (r, 3, 'Add tomato paste, garlic, harissa, coriander, salt and 1 L of water. Simmer until the meat is tender.', 2700),
      (r, 4, 'Add the drained okra and simmer without stirring until soft.', 1200),
      (r, 5, 'Serve with bread.', 0);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'The lemon trick works, no slime at all 👌', now() - interval '2 days' from public.profiles where username = 'mohamed.k';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'mohamed.k' on conflict do nothing;
  end if;

  -- Pomegranate with orange blossom
  if not exists (select 1 from public.recipes where title = 'Pomegranate with orange blossom') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'yasmine.s'), (select id from public.categories where name = 'Desserts'),
      'Pomegranate with orange blossom',
      'Autumn’s jewel from the oasis of Gabès: pomegranate seeds with a little sugar, orange blossom water and almonds.',
      'Gabès', 15, 4, 'EASY', 'PUBLIC', false, 1.8, 'makroudh', 'harissa', 'cookly://photo/season-pomegranate', 4.7, 24, now() - interval '28 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('pomegranate', 'Pomegranates', 2, '', 1),
      ('sugar', 'Sugar', 1, 'tbsp', 2),
      ('orange blossom', 'Orange blossom water', 1, 'tbsp', 3),
      ('almonds', 'Almonds (chopped)', 30, 'g', 4)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Cut the pomegranates in half and tap the back with a spoon to release the seeds.', 0),
      (r, 2, 'Sprinkle with sugar and orange blossom water and stir.', 0),
      (r, 3, 'Chill, then top with chopped almonds before serving.', 900);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'Rommen gabsi 😍 so simple and so good after couscous.', now() - interval '2 days' from public.profiles where username = 'ameni.k';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'ameni.k' on conflict do nothing;
  end if;

  -- Tmar mehchi
  if not exists (select 1 from public.recipes where title = 'Tmar mehchi') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, base_rating, base_count, created_at)
    values ((select id from public.profiles where username = 'ahmed.e'), (select id from public.categories where name = 'Desserts'),
      'Tmar mehchi',
      'Stuffed Deglet Nour dates: new-harvest dates filled with almond paste scented with orange blossom — served with tea for guests and Eid.',
      'Tozeur', 25, 6, 'EASY', 'PUBLIC', false, 2.5, 'makroudh', 'sand', 'cookly://photo/season-dates', 4.8, 41, now() - interval '31 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('deglet nour', 'Deglet Nour dates', 30, '', 1),
      ('almonds', 'Almonds (blanched)', 100, 'g', 2),
      ('sugar', 'Sugar', 2, 'tbsp', 3),
      ('orange blossom', 'Orange blossom water', 1, 'tbsp', 4)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Grind the almonds with the sugar, then add orange blossom water until it forms a paste.', 0),
      (r, 2, 'Slit each date on one side and remove the stone.', 0),
      (r, 3, 'Fill with a small roll of almond paste and mark it with a knife.', 0),
      (r, 4, 'Arrange on a plate and serve with mint tea.', 0);
    insert into public.comments (user_id, recipe_id, content, created_at) select id, r, 'Deglet Nour of Tozeur, the best in the world. Perfect for guests.', now() - interval '2 days' from public.profiles where username = 'yassine.m';
    insert into public.ratings (user_id, recipe_id, stars) select id, r, 5 from public.profiles where username = 'yassine.m' on conflict do nothing;
  end if;
end $$;

-- done ✔  Check: Table Editor → recipes has the 10 seasonal recipes; the "In season" screen lists them.
