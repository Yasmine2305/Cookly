-- Yasmine's (@jazz.cooks) recipes: Mtabga rewritten properly + 4 new Tunisian recipes,
-- with photos (bundled in the app: assets/recipes), timed steps, ratings and comments
-- from the community. Supabase → SQL Editor → paste → Run. Safe to run again.
-- give the app (anon / signed-in roles) access to the v2 tables
grant select on public.souk_prices, public.ingredient_prices to anon, authenticated;
grant insert, delete on public.souk_prices to authenticated;
grant select, insert, update, delete on public.waste_log to authenticated;
grant usage, select on all sequences in schema public to authenticated;

do $$
declare
  me uuid := (select id from public.profiles where username = 'jazz.cooks');
  u_amel uuid := (select id from public.profiles where username = 'amel.k');
  u_yasmine uuid := (select id from public.profiles where username = 'yasmine.s');
  u_ahmed uuid := (select id from public.profiles where username = 'ahmed.e');
  u_mohamed uuid := (select id from public.profiles where username = 'mohamed.k');
  u_ameni uuid := (select id from public.profiles where username = 'ameni.k');
  u_yassine uuid := (select id from public.profiles where username = 'yassine.m');
  u_karim uuid := (select id from public.profiles where username = 'karim.cooks');
  r bigint;
  c bigint;
begin
  if me is null then raise exception 'Account @jazz.cooks not found'; end if;

  -- ingredients these recipes need (existing ones are kept as they are)
  insert into public.ingredients (key, name, color, aisle, price, pack) values
    ('flour', 'Flour', '#F3EBDD', 'Grocery', 1.1, '1 kg'),
    ('beef', 'Beef', '#8E2B1F', 'Butcher', 36, '1 kg'),
    ('chicken', 'Chicken breast', '#F1C7A8', 'Butcher', 16, '1 kg'),
    ('mloukhia', 'Mloukhia powder', '#3C4A1E', 'Spices', 6.5, '250 g'),
    ('bay leaf', 'Bay leaves', '#6F7F3A', 'Spices', 0.8, '1 bag'),
    ('coriander seeds', 'Coriander seeds (tabel)', '#B58A4C', 'Spices', 1.2, '50 g'),
    ('caraway', 'Caraway (karouia)', '#7A5A33', 'Spices', 1.2, '50 g'),
    ('turmeric', 'Turmeric', '#E0A21B', 'Spices', 1.5, '50 g'),
    ('breadcrumbs', 'Breadcrumbs', '#D9B27A', 'Bakery', 1.2, '250 g'),
    ('cucumber', 'Cucumber', '#5E9B4A', 'Vegetables', 1.2, '1 kg'),
    ('olives', 'Olives', '#4B5320', 'Grocery', 4, '250 g'),
    ('mint', 'Dried mint', '#6C8F4E', 'Spices', 1, '1 bag'),
    ('yeast', 'Baker''s yeast', '#C9B28A', 'Bakery', 0.6, '1 sachet'),
    ('sugar', 'Sugar', '#F5F0E6', 'Grocery', 1.4, '1 kg'),
    ('frying oil', 'Frying oil', '#E8C547', 'Grocery', 4.2, '1 L')
  on conflict (key) do nothing;

  -- ===================================================================== 1. Mtabga (your recipe, rewritten)
  select id into r from public.recipes where owner_id = me and lower(title) like 'mtabga%' order by id limit 1;
  if r is null then
    insert into public.recipes (owner_id, title, servings) values (me, 'Mtabga', 4) returning id into r;
  end if;
  update public.recipes set
    title = 'Mtabga',
    category_id = (select id from public.categories where name = 'Tunisian'),
    description = 'Stuffed flatbread from the south of Tunisia: a thin semolina dough wrapped around onion, tomato, pepper and harissa, cooked on a hot tajine until golden and blistered.',
    origin = 'South of Tunisia', time_min = 75, servings = 4, difficulty = 'MEDIUM', visibility = 'PUBLIC',
    is_family = true, cost = 1.2, dish = 'couscous', tone = 'saff', cover_url = 'cookly://photo/mtabga-stack'
  where id = r;
  delete from public.recipe_ingredients where recipe_id = r;
  delete from public.steps where recipe_id = r;
  insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
  select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
    ('semolina', 'Fine semolina', 300, 'g', 1), ('flour', 'Flour', 200, 'g', 2), ('salt', 'Salt', 1, 'tsp', 3),
    ('olive oil', 'Olive oil', 4, 'tbsp', 4), ('onion', 'Onions (finely chopped)', 2, '', 5), ('tomato', 'Tomatoes (diced)', 2, '', 6),
    ('pepper', 'Green pepper (diced)', 1, '', 7), ('harissa', 'Harissa', 1, 'tbsp', 8), ('parsley', 'Parsley (chopped)', 1, 'bunch', 9),
    ('cumin', 'Cumin', 1, 'tsp', 10)
  ) as x(k, l, q, u, p);
  insert into public.steps (recipe_id, position, instruction, timer_sec) values
    (r, 1, 'Mix the semolina, flour and salt. Add about 300 ml of warm water little by little and knead into a soft, smooth dough.', 600),
    (r, 2, 'Cover the dough with a cloth and let it rest.', 1800),
    (r, 3, 'Meanwhile, mix the onions, tomatoes, pepper, parsley, harissa, cumin and 2 tbsp of olive oil. Squeeze the filling well in your hands to remove the water — this keeps the dough from tearing.', 0),
    (r, 4, 'Divide the dough into 8 balls. Oil your hands and the work surface, then stretch each ball into a very thin round.', 0),
    (r, 5, 'Spread 2 spoons of filling on one half, fold the other half over and press the edges to seal.', 0),
    (r, 6, 'Cook on a hot tajine or heavy pan, about 3 minutes per side, until golden with dark blisters.', 360),
    (r, 7, 'Brush with a little olive oil and keep them stacked under a cloth so they stay soft. Serve warm.', 0);
  insert into public.family_stories (recipe_id, cook_name, story, region)
  values (r, 'Omi 3eljia', 'Kenet tayabha kol nhar — she made it every day, by hand, on the clay tajine. No scale, no recipe: just the dough, the onions of the day and a spoon of harissa.', null)
  on conflict (recipe_id) do update set story = excluded.story, cook_name = excluded.cook_name;

  if not exists (select 1 from public.comments where recipe_id = r and user_id = u_ameni) then
    insert into public.comments (user_id, recipe_id, content, photo_url, created_at) values
      (u_ameni, r, 'Exactement comme chez ma tante 😍 Le conseil d’essorer la farce change tout : la pâte ne se déchire plus.', 'cookly://photo/mtabga-plate', now() - interval '6 days'),
      (u_mohamed, r, '3maltha fel tabouna mta3 dar jeddi, bnina barcha 🔥', 'cookly://photo/mtabga-tabouna', now() - interval '4 days'),
      (u_amel, r, 'Very clear steps. I added a little tuna to the filling — also great.', null, now() - interval '2 days');
  end if;
  insert into public.ratings (user_id, recipe_id, stars) values (u_ameni, r, 5), (u_mohamed, r, 5), (u_amel, r, 4), (u_karim, r, 5)
  on conflict (user_id, recipe_id) do nothing;

  -- ===================================================================== 2. Mloukhia
  if not exists (select 1 from public.recipes where owner_id = me and title = 'Mloukhia') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, created_at)
    values (me, (select id from public.categories where name = 'Tunisian'), 'Mloukhia',
      'The black, glossy stew of New Year and family feasts: jute-leaf powder slowly cooked in olive oil with beef until the oil rises to the top.',
      'Tunis', 200, 6, 'MEDIUM', 'PUBLIC', false, 5, 'lentil', 'olive', 'cookly://photo/mloukhia-meat', now() - interval '9 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('mloukhia', 'Mloukhia powder (sifted)', 100, 'g', 1), ('olive oil', 'Olive oil', 250, 'ml', 2), ('beef', 'Beef (shank, large pieces)', 600, 'g', 3),
      ('garlic', 'Garlic (crushed)', 6, 'cloves', 4), ('bay leaf', 'Bay leaves', 3, '', 5), ('coriander seeds', 'Ground coriander (tabel)', 1, 'tbsp', 6),
      ('caraway', 'Ground caraway (karouia)', 1, 'tsp', 7), ('harissa', 'Harissa (optional)', 1, 'tsp', 8), ('salt', 'Salt', 1, 'tsp', 9)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'In a large pot, warm the olive oil on low heat. Add the mloukhia powder and stir constantly so it toasts without burning.', 600),
      (r, 2, 'Pour in 1.5 L of hot water little by little, whisking all the time so no lumps form. Bring to a gentle simmer.', 300),
      (r, 3, 'Add the garlic, bay leaves, coriander, caraway and harissa. Simmer on very low heat, stirring every 10 minutes.', 3600),
      (r, 4, 'Season the beef with salt and add it. Keep cooking slowly until the meat is tender and the oil shines on the surface.', 7200),
      (r, 5, 'Taste, adjust the salt and serve hot with crusty bread.', 0);
    insert into public.comments (user_id, recipe_id, content, photo_url, created_at) values
      (u_yassine, r, 'El mloukhia hedhi mta3 ras el 3am 😋 I followed every timer — the patience is worth it.', 'cookly://photo/mloukhia-bowl', now() - interval '7 days'),
      (u_karim, r, 'Toasting the powder in the oil first = zero lumps. Merci !', null, now() - interval '5 days'),
      (u_yasmine, r, 'Délicieuse. J’ai mis 200 ml d’huile au lieu de 250, toujours aussi brillante.', null, now() - interval '1 day');
    insert into public.ratings (user_id, recipe_id, stars) values (u_yassine, r, 5), (u_karim, r, 5), (u_yasmine, r, 4), (u_amel, r, 5), (u_ahmed, r, 5)
    on conflict (user_id, recipe_id) do nothing;
  end if;

  -- ===================================================================== 3. Tajine maadnous
  if not exists (select 1 from public.recipes where owner_id = me and title = 'Tajine maadnous') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, created_at)
    values (me, (select id from public.categories where name = 'Tunisian'), 'Tajine maadnous',
      'The Tunisian tajine — nothing like the Moroccan one: a baked egg cake with chicken, parsley and cheese, cut into golden squares.',
      'Tunis', 60, 6, 'EASY', 'PUBLIC', false, 2.6, 'mechouia', 'saff', 'cookly://photo/tajine', now() - interval '8 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('chicken', 'Chicken breast (small dice)', 400, 'g', 1), ('onion', 'Onion (chopped)', 1, '', 2), ('olive oil', 'Olive oil', 3, 'tbsp', 3),
      ('turmeric', 'Turmeric', 1, 'tsp', 4), ('eggs', 'Eggs', 8, '', 5), ('cheese', 'Grated cheese', 150, 'g', 6),
      ('parsley', 'Parsley (chopped)', 1, 'bunch', 7), ('breadcrumbs', 'Breadcrumbs', 3, 'tbsp', 8), ('salt', 'Salt & black pepper', 1, 'tsp', 9)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Preheat the oven to 180 °C. Cook the onion and chicken in the olive oil with the turmeric, salt and pepper until the chicken is cooked through.', 600),
      (r, 2, 'Let the chicken cool for a few minutes so it does not cook the eggs.', 300),
      (r, 3, 'Beat the eggs with the cheese, parsley and breadcrumbs, then stir in the chicken.', 0),
      (r, 4, 'Pour into an oiled baking dish and bake until set and golden on top.', 2100),
      (r, 5, 'Let it rest 10 minutes, then cut into squares. Serve warm or cold with a lemon wedge.', 600);
    insert into public.comments (user_id, recipe_id, content, photo_url, created_at) values
      (u_ahmed, r, 'Made it for the family on Sunday, nothing left 😅', 'cookly://photo/tajine-chicken', now() - interval '6 days'),
      (u_amel, r, 'La chapelure, c’est l’astuce : le tajine se tient parfaitement à la découpe.', null, now() - interval '3 days');
    insert into public.ratings (user_id, recipe_id, stars) values (u_ahmed, r, 5), (u_amel, r, 5), (u_mohamed, r, 4), (u_ameni, r, 5)
    on conflict (user_id, recipe_id) do nothing;
  end if;

  -- ===================================================================== 4. Slata tounsia
  if not exists (select 1 from public.recipes where owner_id = me and title = 'Slata tounsia') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, created_at)
    values (me, (select id from public.categories where name = 'Quick'), 'Slata tounsia',
      'The everyday Tunisian salad: tomato, cucumber, pepper and onion cut very small, dressed with olive oil, lemon and dried mint, topped with tuna and egg.',
      'Tunis', 20, 4, 'EASY', 'PUBLIC', false, 2, 'mechouia', 'olive', 'cookly://photo/slata', now() - interval '5 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('tomato', 'Tomatoes', 3, '', 1), ('cucumber', 'Cucumbers', 2, '', 2), ('pepper', 'Green pepper', 1, '', 3),
      ('onion', 'Small onion', 1, '', 4), ('tuna', 'Tuna', 1, 'can', 5), ('eggs', 'Eggs', 2, '', 6), ('olives', 'Olives', 10, '', 7),
      ('olive oil', 'Olive oil', 3, 'tbsp', 8), ('lemon', 'Lemon (juice)', 1, '', 9), ('mint', 'Dried mint', 1, 'tsp', 10)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Hard-boil the eggs, then cool them in cold water.', 600),
      (r, 2, 'Cut the tomatoes, cucumbers, pepper and onion into very small, even dice.', 0),
      (r, 3, 'Dress with olive oil, lemon juice, dried mint and a pinch of salt. Mix gently.', 0),
      (r, 4, 'Top with the tuna, quartered eggs and olives. Serve cold.', 0);
    insert into public.comments (user_id, recipe_id, content, photo_url, created_at) values
      (u_karim, r, 'Perfect student lunch: 15 minutes and cheap.', null, now() - interval '4 days'),
      (u_ameni, r, 'N7ebha zeda bel tfe7 (diced apple) — try it!', null, now() - interval '2 days');
    insert into public.ratings (user_id, recipe_id, stars) values (u_karim, r, 5), (u_ameni, r, 4), (u_yasmine, r, 5)
    on conflict (user_id, recipe_id) do nothing;
  end if;

  -- ===================================================================== 5. Bambalouni
  if not exists (select 1 from public.recipes where owner_id = me and title = 'Bambalouni') then
    insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, cover_url, created_at)
    values (me, (select id from public.categories where name = 'Breakfast'), 'Bambalouni',
      'The Sidi Bou Said doughnut: a light, chewy ring of fried dough rolled in sugar, eaten hot with a mint tea or a citronnade.',
      'Sidi Bou Said, Tunis', 120, 8, 'MEDIUM', 'PUBLIC', false, 0.5, 'makroudh', 'sky', 'cookly://photo/bambalouni', now() - interval '3 days')
    returning id into r;
    insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position)
    select r, (select id from public.ingredients where key = x.k), x.l, x.q, x.u, x.p from (values
      ('flour', 'Flour', 500, 'g', 1), ('yeast', 'Baker''s yeast', 10, 'g', 2), ('sugar', 'Sugar (+ more to coat)', 2, 'tbsp', 3),
      ('salt', 'Salt', 1, 'tsp', 4), ('frying oil', 'Oil for frying', 1, 'l', 5)
    ) as x(k, l, q, u, p);
    insert into public.steps (recipe_id, position, instruction, timer_sec) values
      (r, 1, 'Dissolve the yeast and 1 tbsp of sugar in 350 ml of warm water. Wait until it foams.', 600),
      (r, 2, 'Add the flour and salt and beat into a very soft, sticky dough. Slap it in the bowl with your hand for 10 minutes.', 600),
      (r, 3, 'Cover and let the dough rise in a warm place until doubled.', 5400),
      (r, 4, 'Heat the oil to 180 °C. With oiled hands, pull off a ball of dough, push your thumbs through the middle and stretch it into a thin ring.', 0),
      (r, 5, 'Fry each ring about 1 minute per side, until golden.', 120),
      (r, 6, 'Drain on paper, roll in sugar and eat hot.', 0);
    insert into public.comments (user_id, recipe_id, content, photo_url, created_at) values
      (u_mohamed, r, 'Kima mta3 Sidi Bou Said bedhabt 🍩☕', 'cookly://photo/bambalouni-frying', now() - interval '2 days'),
      (u_yassine, r, 'Tip: very wet dough + oiled hands = the perfect ring.', null, now() - interval '1 day'),
      (u_ahmed, r, 'Fried them too long the first time — 1 minute per side really is enough.', null, now() - interval '10 hours');
    insert into public.ratings (user_id, recipe_id, stars) values (u_mohamed, r, 5), (u_yassine, r, 5), (u_ahmed, r, 4), (u_amel, r, 5)
    on conflict (user_id, recipe_id) do nothing;
  end if;

  -- a few likes on the community's comments
  insert into public.comment_likes (user_id, comment_id)
  select u, cm.id from public.comments cm
  join public.recipes rr on rr.id = cm.recipe_id and rr.owner_id = me
  cross join unnest(array[me, u_karim, u_amel]) as u
  where cm.photo_url like 'cookly://%' and cm.user_id <> u
  on conflict do nothing;
end $$;

-- done ✔  Check: Table Editor → recipes → 5 recipes owned by jazz.cooks.
