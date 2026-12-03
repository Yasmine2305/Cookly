-- =====================================================================
-- Cookly — Supabase backend (schema + security + triggers + demo data)
-- Run ONCE in Supabase → SQL Editor → New query → paste everything → Run.
-- It deletes the previous Cookly tables first, so it can be run again.
-- Demo account: karim@cookly.tn / cookly123
-- =====================================================================

-- ---------- 0. clean previous versions ----------
drop trigger if exists on_auth_user_created on auth.users;
drop view if exists public.recipe_cards cascade;
drop table if exists public.shopping_items, public.shopping_lists, public.meal_plan_entries, public.meal_plans, public.fridge_items,
  public.notifications, public.follows, public.favorites, public.comment_likes, public.comments, public.ratings,
  public.steps, public.recipe_ingredients, public.family_stories, public.recipes, public.ingredients, public.categories,
  public.stores, public.profiles cascade;
drop type if exists public.visibility, public.difficulty, public.user_role, public.meal_type, public.notification_type cascade;
drop function if exists public.handle_new_user() cascade;
drop function if exists public.refresh_avg_rating() cascade;
drop function if exists public.match_recipes(uuid) cascade;
drop function if exists public.cookly_seed_user(text, text, text, text, text, text, text) cascade;
drop policy if exists "upload own covers" on storage.objects;
drop policy if exists "delete own covers" on storage.objects;
drop policy if exists "cookly upload own files" on storage.objects;
drop policy if exists "cookly delete own files" on storage.objects;
drop policy if exists "cookly read files" on storage.objects;
-- old demo accounts (seeded cooks) are recreated below
delete from auth.users where raw_user_meta_data->>'seed' = 'true';

-- ---------- 1. tables (classes of the class diagram) ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  display_name text not null,
  city text,
  bio text,
  color text not null default '#EE7A1E',
  role text not null default 'MEMBER' check (role in ('MEMBER','ADMIN')),
  alerts boolean not null default true,
  home_lat double precision not null default 36.8915,
  home_lng double precision not null default 10.1855,
  home_label text not null default 'El Ghazela',
  created_at timestamptz not null default now()
);

create table public.categories (
  id serial primary key,
  name text not null unique,
  tone text not null default 'saff'
);

create table public.ingredients (
  id bigint generated always as identity primary key,
  key text not null unique,
  name text not null,
  color text not null default '#D8C3A5',
  aisle text not null default 'Grocery',
  price numeric not null default 1.5,
  pack text
);

create table public.recipes (
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  category_id int references public.categories(id) on delete set null,
  title text not null check (length(trim(title)) > 0),
  description text,
  origin text,
  time_min int not null default 30 check (time_min > 0),
  servings int not null default 2 check (servings > 0),
  difficulty text not null default 'EASY' check (difficulty in ('EASY','MEDIUM','HARD')),
  visibility text not null default 'PRIVATE' check (visibility in ('PRIVATE','PUBLIC')),
  is_family boolean not null default false,
  cost numeric not null default 3,
  dish text not null default 'lentil',
  tone text not null default 'saff',
  cover_url text,
  base_rating numeric not null default 0,
  base_count int not null default 0,
  created_at timestamptz not null default now()
);

create table public.family_stories (
  recipe_id bigint primary key references public.recipes(id) on delete cascade,
  cook_name text not null,
  story text not null,
  region text
);

create table public.recipe_ingredients (
  recipe_id bigint not null references public.recipes(id) on delete cascade,
  ingredient_id bigint not null references public.ingredients(id),
  label text not null,
  quantity numeric,
  unit text not null default '',
  position int not null,
  primary key (recipe_id, ingredient_id)
);

create table public.steps (
  recipe_id bigint not null references public.recipes(id) on delete cascade,
  position int not null,
  instruction text not null,
  timer_sec int not null default 0,
  primary key (recipe_id, position)
);

create table public.ratings (
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipe_id bigint not null references public.recipes(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table public.comments (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipe_id bigint not null references public.recipes(id) on delete cascade,
  content text not null check (length(trim(content)) > 0),
  photo_url text,
  photo_dish text,
  created_at timestamptz not null default now()
);

create table public.comment_likes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  comment_id bigint not null references public.comments(id) on delete cascade,
  primary key (user_id, comment_id)
);

create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipe_id bigint not null references public.recipes(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, recipe_id)
);

create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  followee_id uuid not null references public.profiles(id) on delete cascade,
  since timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('NEW_COMMENT','NEW_RATING','NEW_FOLLOWER','STEP_TIMER','SHOPPING_REMINDER')),
  title text not null,
  body text,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.fridge_items (
  user_id uuid not null references public.profiles(id) on delete cascade,
  ingredient_id bigint not null references public.ingredients(id),
  added_at timestamptz not null default now(),
  primary key (user_id, ingredient_id)
);

create table public.meal_plan_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipe_id bigint not null references public.recipes(id) on delete cascade,
  day date not null,
  meal_type text not null check (meal_type in ('BREAKFAST','LUNCH','DINNER','SNACK')),
  servings int not null default 2
);

create table public.shopping_items (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  ingredient_id bigint references public.ingredients(id),
  name text not null,
  quantity numeric,
  unit text not null default '',
  aisle text not null default 'Other',
  price numeric not null default 0,
  checked boolean not null default false,
  from_plan boolean not null default false
);

create table public.stores (
  id serial primary key,
  name text not null,
  letter text not null,
  color text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  opens text not null,
  closes text not null
);

create index on public.recipes(owner_id);
create index on public.comments(recipe_id);
create index on public.meal_plan_entries(user_id, day);

-- ---------- 2. recipe cards view (rating, author, favourite) ----------
create view public.recipe_cards with (security_invoker = on) as
select r.*,
  p.display_name as owner_name, p.color as owner_color, p.city as owner_city,
  c.name as category, c.tone as category_tone,
  (select count(*) from public.ratings x where x.recipe_id = r.id)::int as n_r,
  (select coalesce(sum(x.stars), 0) from public.ratings x where x.recipe_id = r.id)::int as s_r,
  exists (select 1 from public.favorites f where f.recipe_id = r.id and f.user_id = auth.uid()) as is_fav,
  coalesce((select string_agg(lower(ri.label), ' ') from public.recipe_ingredients ri where ri.recipe_id = r.id), '') as ingredient_text
from public.recipes r
join public.profiles p on p.id = r.owner_id
left join public.categories c on c.id = r.category_id;

-- ---------- 3. new account → profile + starter kitchen ----------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  uname text := lower(coalesce(nullif(meta->>'username', ''), 'cook_' || left(new.id::text, 8)));
  monday date := date_trunc('week', current_date)::date;
begin
  if exists (select 1 from profiles where username = uname) then uname := uname || '_' || left(new.id::text, 4); end if;
  insert into profiles (id, username, display_name, city, color)
  values (new.id, uname, coalesce(nullif(meta->>'display_name', ''), uname), coalesce(meta->>'city', 'Tunis'), coalesce(meta->>'color', '#EE7A1E'));

  if coalesce(meta->>'seed', 'false') <> 'true' then
    -- a starter fridge and week so every new member can try the smart kitchen right away
    insert into fridge_items (user_id, ingredient_id)
      select new.id, id from ingredients where key in ('eggs','tomato','garlic','harissa','olive oil','onion','pasta','lemon','bread','cumin');
    insert into meal_plan_entries (user_id, recipe_id, day, meal_type, servings)
      select new.id, r.id, monday + d.n, d.meal, 2
      from (values ('Red lentil stew', 0, 'LUNCH'), ('Ojja with merguez', 2, 'DINNER'), ('Grandma Fatma''s Lablabi', 5, 'LUNCH'), ('Sfaxian fish couscous', 6, 'LUNCH')) as d(title, n, meal)
      join recipes r on r.title = d.title and r.visibility = 'PUBLIC';
    insert into notifications (user_id, type, title, body, link)
      values (new.id, 'NEW_FOLLOWER', 'Welcome to Cookly!', 'Save your first recipe with the + button.', '/create');
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------- 4. row level security ----------
alter table public.profiles enable row level security;
create policy "profiles readable" on public.profiles for select using (true);
create policy "edit own profile" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());

alter table public.categories enable row level security;
create policy "categories readable" on public.categories for select using (true);
alter table public.stores enable row level security;
create policy "stores readable" on public.stores for select using (true);
alter table public.ingredients enable row level security;
create policy "ingredients readable" on public.ingredients for select using (true);
create policy "members add ingredients" on public.ingredients for insert to authenticated with check (true);

alter table public.recipes enable row level security;
create policy "read public or own recipes" on public.recipes for select using (visibility = 'PUBLIC' or owner_id = auth.uid());
create policy "create own recipes" on public.recipes for insert to authenticated with check (owner_id = auth.uid());
create policy "edit own recipes" on public.recipes for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own recipes" on public.recipes for delete using (owner_id = auth.uid());

alter table public.steps enable row level security;
create policy "read steps" on public.steps for select using (exists (select 1 from public.recipes r where r.id = recipe_id));
create policy "owner writes steps" on public.steps for all
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = auth.uid()));
alter table public.recipe_ingredients enable row level security;
create policy "read recipe ingredients" on public.recipe_ingredients for select using (exists (select 1 from public.recipes r where r.id = recipe_id));
create policy "owner writes recipe ingredients" on public.recipe_ingredients for all
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = auth.uid()));
alter table public.family_stories enable row level security;
create policy "read family stories" on public.family_stories for select using (exists (select 1 from public.recipes r where r.id = recipe_id));
create policy "owner writes family stories" on public.family_stories for all
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = auth.uid()));

alter table public.ratings enable row level security;
create policy "ratings readable" on public.ratings for select using (true);
create policy "rate as myself" on public.ratings for insert to authenticated with check (user_id = auth.uid());
create policy "change my rating" on public.ratings for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "remove my rating" on public.ratings for delete using (user_id = auth.uid());

alter table public.comments enable row level security;
create policy "comments readable" on public.comments for select using (true);
create policy "comment as myself" on public.comments for insert to authenticated with check (user_id = auth.uid());
create policy "edit my comment" on public.comments for update using (user_id = auth.uid());
create policy "author or admin deletes comment" on public.comments for delete
  using (user_id = auth.uid() or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ADMIN'));

alter table public.comment_likes enable row level security;
create policy "likes readable" on public.comment_likes for select using (true);
create policy "like as myself" on public.comment_likes for insert to authenticated with check (user_id = auth.uid());
create policy "unlike" on public.comment_likes for delete using (user_id = auth.uid());

alter table public.favorites enable row level security;
create policy "own favorites" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table public.follows enable row level security;
create policy "follows readable" on public.follows for select using (true);
create policy "follow as myself" on public.follows for insert to authenticated with check (follower_id = auth.uid());
create policy "unfollow" on public.follows for delete using (follower_id = auth.uid());

alter table public.notifications enable row level security;
create policy "read own notifications" on public.notifications for select using (user_id = auth.uid());
create policy "mark own notifications" on public.notifications for update using (user_id = auth.uid());
create policy "notify myself" on public.notifications for insert to authenticated with check (user_id = auth.uid());

alter table public.fridge_items enable row level security;
create policy "own fridge" on public.fridge_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table public.meal_plan_entries enable row level security;
create policy "own plan" on public.meal_plan_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
alter table public.shopping_items enable row level security;
create policy "own shopping list" on public.shopping_items for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- 5. API access (new Supabase projects need explicit grants) ----------
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;
grant insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ---------- 6. photo storage: public bucket "recipes", each member writes in their own folder ----------
insert into storage.buckets (id, name, public) values ('recipes', 'recipes', true) on conflict (id) do update set public = true;
create policy "cookly read files" on storage.objects for select using (bucket_id = 'recipes');
create policy "cookly upload own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'recipes' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "cookly delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'recipes' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- 7. demo data ----------
create or replace function public.cookly_seed_user(p_email text, p_password text, p_username text, p_name text, p_city text, p_color text, p_bio text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid := gen_random_uuid();
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', p_email, crypt(p_password, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}',
    jsonb_build_object('username', p_username, 'display_name', p_name, 'city', p_city, 'color', p_color, 'seed', 'true'),
    now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', p_email, 'email_verified', true), 'email', now(), now(), now());
  update profiles set bio = p_bio where id = uid;
  return uid;
end $$;

insert into public.categories (name, tone) values
  ('Tunisian', 'saff'),
  ('Quick', 'sky'),
  ('Budget', 'olive'),
  ('Vegetarian', 'olive'),
  ('Desserts', 'harissa'),
  ('Breakfast', 'sand');

insert into public.ingredients (key, name, color, aisle, price, pack) values
  ('chickpeas', 'Chickpeas', '#E9C98E', 'Grocery', 2.4, '400 g'),
  ('bread', 'Bread', '#D9A35A', 'Bakery', 0.4, '1 baguette'),
  ('garlic', 'Garlic', '#EFE6D6', 'Vegetables', 0.5, '1 head'),
  ('cumin', 'Cumin', '#8A5A2B', 'Spices', 1.5, '50 g'),
  ('harissa', 'Harissa', '#B8241B', 'Grocery', 2, '1 jar'),
  ('olive oil', 'Olive oil', '#B5A52A', 'Grocery', 9, '500 ml'),
  ('eggs', 'Eggs', '#F6E7C1', 'Dairy', 2.6, '6 eggs'),
  ('lemon', 'Lemon', '#F5D23A', 'Vegetables', 0.5, '2 lemons'),
  ('tomato', 'Tomato', '#E2352B', 'Vegetables', 1.2, '1 kg'),
  ('pepper', 'Green pepper', '#4E9A3B', 'Vegetables', 1.2, '500 g'),
  ('merguez', 'Merguez', '#9B2D1F', 'Butcher', 4.5, '6 pieces'),
  ('lentils', 'Red lentils', '#E58A3C', 'Grocery', 1.6, '500 g'),
  ('onion', 'Onion', '#C77A9A', 'Vegetables', 0.8, '1 kg'),
  ('carrot', 'Carrot', '#F08A24', 'Vegetables', 0.8, '1 kg'),
  ('malsouka', 'Malsouka sheets', '#F4E7CF', 'Bakery', 1.8, '10 sheets'),
  ('tuna', 'Tuna', '#9DB4C0', 'Grocery', 3.5, '1 can'),
  ('parsley', 'Parsley', '#5C8A2E', 'Vegetables', 0.5, '1 bunch'),
  ('capers', 'Capers', '#6E7F3A', 'Grocery', 2.2, '1 jar'),
  ('pasta', 'Pasta', '#F2C46B', 'Grocery', 1.4, '500 g'),
  ('cheese', 'Grated cheese', '#F3D27A', 'Dairy', 3.2, '100 g'),
  ('couscous', 'Couscous', '#F7DC92', 'Grocery', 1.9, '1 kg'),
  ('fish', 'Fish (mullet)', '#9DB4C0', 'Fishmonger', 9.5, '500 g'),
  ('pumpkin', 'Pumpkin', '#E1752A', 'Vegetables', 1.5, '500 g'),
  ('semolina', 'Semolina', '#EBD9A8', 'Grocery', 1.6, '1 kg'),
  ('dates', 'Date paste', '#7A3A14', 'Grocery', 4, '500 g'),
  ('honey', 'Honey', '#E2A22A', 'Grocery', 8, '250 g'),
  ('salt', 'Salt', '#E8E2D6', 'Spices', 0.3, '1 kg'),
  ('milk', 'Milk', '#F4F1EA', 'Dairy', 1.4, '1 L');

insert into public.stores (name, letter, color, address, lat, lng, opens, closes) values
  ('Monoprix El Ghazela', 'M', '#D63A1F', 'Av. de la République, El Ghazela', 36.8957, 10.1885, '08:00', '21:00'),
  ('Carrefour Market Ariana', 'C', '#2E6BB3', 'Route de Raoued, Ariana', 36.8826, 10.194, '08:30', '22:00'),
  ('Aziza Raoued', 'A', '#5C8A2E', 'Cité Ennasr, Raoued', 36.9012, 10.17, '08:00', '20:00'),
  ('Magasin Général Ariana', 'G', '#C25A0A', 'Av. Habib Bourguiba, Ariana', 36.864, 10.165, '09:00', '20:30'),
  ('Monoprix Ennasr', 'M', '#D63A1F', 'Ennasr 2', 36.859, 10.159, '08:00', '21:30');

do $$
declare
  u_karimcooks uuid;
  u_amelk uuid;
  u_yasmines uuid;
  u_ahmede uuid;
  u_mohamedk uuid;
  u_yassinem uuid;
  u_amenik uuid;
  r_lablabi bigint;
  r_ojja bigint;
  r_lentil bigint;
  r_brik bigint;
  r_mechouia bigint;
  r_pasta bigint;
  r_couscous bigint;
  r_makroudh bigint;
  monday date := date_trunc('week', current_date)::date;
begin
  u_karimcooks := public.cookly_seed_user('karim@cookly.tn', 'cookly123', 'karim.cooks', 'Karim Mansour', 'Ariana, El Ghazela', '#EE7A1E', 'Sup’Com student cooking on a budget. Saving my grandmother’s recipes.');
  u_amelk := public.cookly_seed_user('amel@cookly.tn', 'seed-amel.k-6eb2r98r9jm', 'amel.k', 'Amel K.', 'Sfax', '#D63A1F', null);
  u_yasmines := public.cookly_seed_user('yasmine@cookly.tn', 'seed-yasmine.s-25zjhkmxotc', 'yasmine.s', 'Yasmine S.', 'Tunis', '#5C8A2E', null);
  u_ahmede := public.cookly_seed_user('ahmed@cookly.tn', 'seed-ahmed.e-1g0l2cgxh9l', 'ahmed.e', 'Ahmed E.', 'La Marsa', '#2E6BB3', null);
  u_mohamedk := public.cookly_seed_user('mohamed@cookly.tn', 'seed-mohamed.k-hciv6lngd17', 'mohamed.k', 'Mohamed K.', 'Sousse', '#8A5A2B', null);
  u_yassinem := public.cookly_seed_user('yassine@cookly.tn', 'seed-yassine.m-9p1b1dqnaqv', 'yassine.m', 'Yassine M.', 'Sfax', '#C25A0A', null);
  u_amenik := public.cookly_seed_user('ameni@cookly.tn', 'seed-ameni.k-hww2pf2na8p', 'ameni.k', 'Ameni K.', 'Kairouan', '#7A4FA0', null);

  insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
  values (u_karimcooks, (select id from public.categories where name = 'Tunisian'), 'Grandma Fatma''s Lablabi', 'The Tunis street breakfast: chickpeas in a cumin broth poured over stale bread, with a soft egg, harissa and olive oil.', 'Bab Souika, Tunis', 25, 2, 'EASY', 'PUBLIC', true, 2.8, 'lablabi', 'sky', 4.8, 126, now() - interval '12 days')
  returning id into r_lablabi;
  insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position) values
    (r_lablabi, (select id from public.ingredients where key = 'chickpeas'), 'Chickpeas (soaked)', 200, 'g', 1),
    (r_lablabi, (select id from public.ingredients where key = 'bread'), 'Stale bread', 2, 'slices', 2),
    (r_lablabi, (select id from public.ingredients where key = 'garlic'), 'Garlic', 3, 'cloves', 3),
    (r_lablabi, (select id from public.ingredients where key = 'cumin'), 'Cumin', 1, 'tsp', 4),
    (r_lablabi, (select id from public.ingredients where key = 'harissa'), 'Harissa', 1, 'tbsp', 5),
    (r_lablabi, (select id from public.ingredients where key = 'olive oil'), 'Olive oil', 2, 'tbsp', 6),
    (r_lablabi, (select id from public.ingredients where key = 'eggs'), 'Eggs', 2, '', 7),
    (r_lablabi, (select id from public.ingredients where key = 'lemon'), 'Lemon', 0.5, '', 8);
  insert into public.steps (recipe_id, position, instruction, timer_sec) values
    (r_lablabi, 1, 'Simmer the soaked chickpeas in salted water until tender.', 1500),
    (r_lablabi, 2, 'Crush the garlic with the cumin and a pinch of salt.', 0),
    (r_lablabi, 3, 'Tear the stale bread into bite-size pieces in a deep bowl.', 0),
    (r_lablabi, 4, 'Pour the hot chickpeas and broth over the bread. Let it soak.', 120),
    (r_lablabi, 5, 'Crack a soft-poached egg on top, add harissa and olive oil.', 180),
    (r_lablabi, 6, 'Finish with lemon juice and cumin. Mix and eat hot!', 0);
  insert into public.family_stories (recipe_id, cook_name, story, region) values (r_lablabi, 'Fatma B.', '“Every winter morning, my grandmother set the chickpeas to soak the night before. She said lablabi is not a recipe, it is patience.”', 'Bab Souika, Tunis');

  insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
  values (u_amelk, (select id from public.categories where name = 'Tunisian'), 'Ojja with merguez', 'Eggs poached in a spicy tomato and pepper sauce with grilled merguez. One pan, twenty minutes.', 'Sfax style', 20, 2, 'EASY', 'PUBLIC', false, 6.5, 'ojja', 'harissa', 4.6, 88, now() - interval '5 days')
  returning id into r_ojja;
  insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position) values
    (r_ojja, (select id from public.ingredients where key = 'eggs'), 'Eggs', 3, '', 1),
    (r_ojja, (select id from public.ingredients where key = 'tomato'), 'Tomato', 2, '', 2),
    (r_ojja, (select id from public.ingredients where key = 'pepper'), 'Green pepper', 1, '', 3),
    (r_ojja, (select id from public.ingredients where key = 'garlic'), 'Garlic', 2, 'cloves', 4),
    (r_ojja, (select id from public.ingredients where key = 'harissa'), 'Harissa', 1, 'tbsp', 5),
    (r_ojja, (select id from public.ingredients where key = 'merguez'), 'Merguez', 3, '', 6),
    (r_ojja, (select id from public.ingredients where key = 'olive oil'), 'Olive oil', 2, 'tbsp', 7);
  insert into public.steps (recipe_id, position, instruction, timer_sec) values
    (r_ojja, 1, 'Brown the merguez in olive oil, then set them aside.', 300),
    (r_ojja, 2, 'Soften the sliced pepper and garlic in the same pan.', 240),
    (r_ojja, 3, 'Add grated tomato, harissa and a splash of water. Simmer.', 420),
    (r_ojja, 4, 'Put the merguez back, make three wells and crack in the eggs.', 0),
    (r_ojja, 5, 'Cover and cook until the whites set. Serve with bread.', 240);

  insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
  values (u_yasmines, (select id from public.categories where name = 'Budget'), 'Red lentil stew', 'Cheap, filling and ready in one pot: red lentils with onion, carrot and cumin.', 'Student budget', 35, 2, 'EASY', 'PUBLIC', false, 3, 'lentil', 'saff', 4.7, 64, now() - interval '20 days')
  returning id into r_lentil;
  insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position) values
    (r_lentil, (select id from public.ingredients where key = 'lentils'), 'Red lentils', 200, 'g', 1),
    (r_lentil, (select id from public.ingredients where key = 'onion'), 'Onion', 1, '', 2),
    (r_lentil, (select id from public.ingredients where key = 'carrot'), 'Carrot', 1, '', 3),
    (r_lentil, (select id from public.ingredients where key = 'tomato'), 'Tomato', 2, '', 4),
    (r_lentil, (select id from public.ingredients where key = 'cumin'), 'Cumin', 1, 'tsp', 5),
    (r_lentil, (select id from public.ingredients where key = 'olive oil'), 'Olive oil', 1, 'tbsp', 6);
  insert into public.steps (recipe_id, position, instruction, timer_sec) values
    (r_lentil, 1, 'Rinse the lentils until the water runs clear.', 0),
    (r_lentil, 2, 'Fry the chopped onion and carrot in olive oil.', 300),
    (r_lentil, 3, 'Add tomato and cumin, cook for two minutes.', 120),
    (r_lentil, 4, 'Add the lentils and 600 ml of water. Simmer until creamy.', 1200),
    (r_lentil, 5, 'Season, add a drizzle of oil and serve.', 0);

  insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
  values (u_ahmede, (select id from public.categories where name = 'Quick'), 'Brik à l’œuf', 'Crispy malsouka folded around a runny egg, tuna, parsley and capers.', 'Ramadan classic', 15, 2, 'MEDIUM', 'PUBLIC', false, 2, 'brik', 'olive', 4.9, 203, now() - interval '30 days')
  returning id into r_brik;
  insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position) values
    (r_brik, (select id from public.ingredients where key = 'malsouka'), 'Malsouka sheets', 2, '', 1),
    (r_brik, (select id from public.ingredients where key = 'eggs'), 'Eggs', 2, '', 2),
    (r_brik, (select id from public.ingredients where key = 'tuna'), 'Tuna', 80, 'g', 3),
    (r_brik, (select id from public.ingredients where key = 'parsley'), 'Parsley', 1, 'bunch', 4),
    (r_brik, (select id from public.ingredients where key = 'capers'), 'Capers', 1, 'tbsp', 5),
    (r_brik, (select id from public.ingredients where key = 'lemon'), 'Lemon', 0.5, '', 6);
  insert into public.steps (recipe_id, position, instruction, timer_sec) values
    (r_brik, 1, 'Mix the tuna with chopped parsley and capers.', 0),
    (r_brik, 2, 'Lay a malsouka sheet flat and put the filling in the centre.', 0),
    (r_brik, 3, 'Crack an egg on the filling and fold the sheet into a triangle.', 0),
    (r_brik, 4, 'Fry in hot oil until golden on both sides.', 90),
    (r_brik, 5, 'Drain and serve with lemon.', 0);

  insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
  values (u_karimcooks, (select id from public.categories where name = 'Vegetarian'), 'Slata mechouia', 'Grilled peppers and tomatoes crushed with garlic and olive oil. Great with bread and a boiled egg.', 'Grilled salad', 30, 2, 'EASY', 'PRIVATE', false, 3.5, 'mechouia', 'sand', 4.5, 51, now() - interval '3 days')
  returning id into r_mechouia;
  insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position) values
    (r_mechouia, (select id from public.ingredients where key = 'pepper'), 'Green pepper', 3, '', 1),
    (r_mechouia, (select id from public.ingredients where key = 'tomato'), 'Tomato', 3, '', 2),
    (r_mechouia, (select id from public.ingredients where key = 'garlic'), 'Garlic', 2, 'cloves', 3),
    (r_mechouia, (select id from public.ingredients where key = 'onion'), 'Onion', 1, '', 4),
    (r_mechouia, (select id from public.ingredients where key = 'olive oil'), 'Olive oil', 3, 'tbsp', 5),
    (r_mechouia, (select id from public.ingredients where key = 'eggs'), 'Eggs', 1, '', 6);
  insert into public.steps (recipe_id, position, instruction, timer_sec) values
    (r_mechouia, 1, 'Grill the peppers, tomatoes and onion until charred.', 900),
    (r_mechouia, 2, 'Put them in a covered bowl for ten minutes, then peel.', 600),
    (r_mechouia, 3, 'Chop everything finely with the garlic.', 0),
    (r_mechouia, 4, 'Season with salt and olive oil. Top with a boiled egg.', 0);

  insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
  values (u_karimcooks, (select id from public.categories where name = 'Quick'), 'Student tomato pasta', 'The dorm classic: pasta in a quick garlic and tomato sauce with grated cheese.', '15-minute dinner', 15, 2, 'EASY', 'PRIVATE', false, 2.5, 'pasta', 'saff', 4.3, 39, now() - interval '8 days')
  returning id into r_pasta;
  insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position) values
    (r_pasta, (select id from public.ingredients where key = 'pasta'), 'Pasta', 200, 'g', 1),
    (r_pasta, (select id from public.ingredients where key = 'tomato'), 'Tomato', 2, '', 2),
    (r_pasta, (select id from public.ingredients where key = 'garlic'), 'Garlic', 2, 'cloves', 3),
    (r_pasta, (select id from public.ingredients where key = 'olive oil'), 'Olive oil', 2, 'tbsp', 4),
    (r_pasta, (select id from public.ingredients where key = 'cheese'), 'Grated cheese', 40, 'g', 5);
  insert into public.steps (recipe_id, position, instruction, timer_sec) values
    (r_pasta, 1, 'Boil the pasta in salted water.', 600),
    (r_pasta, 2, 'Meanwhile fry the garlic in olive oil and add the grated tomato.', 300),
    (r_pasta, 3, 'Drain the pasta, keeping a little water, and toss it in the sauce.', 0),
    (r_pasta, 4, 'Serve with grated cheese.', 0);

  insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
  values (u_yassinem, (select id from public.categories where name = 'Tunisian'), 'Sfaxian fish couscous', 'Steamed couscous with a red fish sauce, pumpkin and harissa — the Sunday lunch of Sfax.', 'Family Sunday', 70, 2, 'HARD', 'PUBLIC', true, 12, 'couscous', 'sky', 4.9, 142, now() - interval '45 days')
  returning id into r_couscous;
  insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position) values
    (r_couscous, (select id from public.ingredients where key = 'couscous'), 'Couscous', 300, 'g', 1),
    (r_couscous, (select id from public.ingredients where key = 'fish'), 'Fish (mullet)', 500, 'g', 2),
    (r_couscous, (select id from public.ingredients where key = 'tomato'), 'Tomato', 2, '', 3),
    (r_couscous, (select id from public.ingredients where key = 'onion'), 'Onion', 1, '', 4),
    (r_couscous, (select id from public.ingredients where key = 'harissa'), 'Harissa', 1, 'tbsp', 5),
    (r_couscous, (select id from public.ingredients where key = 'pumpkin'), 'Pumpkin', 200, 'g', 6),
    (r_couscous, (select id from public.ingredients where key = 'olive oil'), 'Olive oil', 3, 'tbsp', 7);
  insert into public.steps (recipe_id, position, instruction, timer_sec) values
    (r_couscous, 1, 'Make the sauce: fry onion, tomato and harissa in olive oil.', 600),
    (r_couscous, 2, 'Add water and pumpkin, simmer.', 900),
    (r_couscous, 3, 'Steam the couscous above the sauce, then fluff it with oil.', 1200),
    (r_couscous, 4, 'Poach the fish in the sauce.', 600),
    (r_couscous, 5, 'Moisten the couscous with sauce and arrange the fish on top.', 0);
  insert into public.family_stories (recipe_id, cook_name, story, region) values (r_couscous, 'Hédi M.', '“My father cleaned the mullet on the port of Sfax at dawn. The couscous was steamed three times, never less.”', 'Sfax');

  insert into public.recipes (owner_id, category_id, title, description, origin, time_min, servings, difficulty, visibility, is_family, cost, dish, tone, base_rating, base_count, created_at)
  values (u_amenik, (select id from public.categories where name = 'Desserts'), 'Makroudh of Kairouan', 'Semolina diamonds filled with dates, fried and dipped in honey.', 'Eid dessert', 60, 2, 'MEDIUM', 'PUBLIC', false, 4, 'makroudh', 'harissa', 4.7, 77, now() - interval '60 days')
  returning id into r_makroudh;
  insert into public.recipe_ingredients (recipe_id, ingredient_id, label, quantity, unit, position) values
    (r_makroudh, (select id from public.ingredients where key = 'semolina'), 'Semolina', 300, 'g', 1),
    (r_makroudh, (select id from public.ingredients where key = 'dates'), 'Date paste', 200, 'g', 2),
    (r_makroudh, (select id from public.ingredients where key = 'olive oil'), 'Olive oil', 4, 'tbsp', 3),
    (r_makroudh, (select id from public.ingredients where key = 'honey'), 'Honey', 3, 'tbsp', 4);
  insert into public.steps (recipe_id, position, instruction, timer_sec) values
    (r_makroudh, 1, 'Rub the semolina with warm oil, then add water to make a dough.', 0),
    (r_makroudh, 2, 'Roll the dough into a log and press a line of date paste inside.', 0),
    (r_makroudh, 3, 'Close, flatten and cut into diamonds.', 0),
    (r_makroudh, 4, 'Fry until golden, then dip in warm honey.', 480);

  insert into public.comments (user_id, recipe_id, content, photo_dish, created_at) values (u_amelk, r_lablabi, 'Made it this morning with my roommates — the soaked bread trick is everything. Tip: add capers!', 'lablabi', now() - interval '2 hours');
  insert into public.ratings (user_id, recipe_id, stars, created_at) values (u_amelk, r_lablabi, 5, now() - interval '2 hours') on conflict do nothing;
  insert into public.comments (user_id, recipe_id, content, photo_dish, created_at) values (u_yasmines, r_lablabi, 'Exactly like in Bab Souika. My grandmother approves 😄', null, now() - interval '26 hours');
  insert into public.ratings (user_id, recipe_id, stars, created_at) values (u_yasmines, r_lablabi, 5, now() - interval '26 hours') on conflict do nothing;
  insert into public.comments (user_id, recipe_id, content, photo_dish, created_at) values (u_mohamedk, r_lablabi, 'Great and cheap. I used canned chickpeas to save time, worked fine.', null, now() - interval '72 hours');
  insert into public.ratings (user_id, recipe_id, stars, created_at) values (u_mohamedk, r_lablabi, 4, now() - interval '72 hours') on conflict do nothing;
  insert into public.comments (user_id, recipe_id, content, photo_dish, created_at) values (u_karimcooks, r_brik, 'Finally got the fold right on the third try. Crispy perfection.', null, now() - interval '50 hours');
  insert into public.ratings (user_id, recipe_id, stars, created_at) values (u_karimcooks, r_brik, 5, now() - interval '50 hours') on conflict do nothing;
  insert into public.comments (user_id, recipe_id, content, photo_dish, created_at) values (u_yasmines, r_brik, 'Ramadan saver. Fry one at a time!', null, now() - interval '120 hours');
  insert into public.ratings (user_id, recipe_id, stars, created_at) values (u_yasmines, r_brik, 5, now() - interval '120 hours') on conflict do nothing;
  insert into public.comments (user_id, recipe_id, content, photo_dish, created_at) values (u_yassinem, r_ojja, 'Added a bit more harissa. Perfect with fresh bread.', null, now() - interval '30 hours');
  insert into public.ratings (user_id, recipe_id, stars, created_at) values (u_yassinem, r_ojja, 4, now() - interval '30 hours') on conflict do nothing;
  insert into public.comments (user_id, recipe_id, content, photo_dish, created_at) values (u_amelk, r_couscous, 'This is how my aunt does it in Sfax. Thank you for sharing.', null, now() - interval '200 hours');
  insert into public.ratings (user_id, recipe_id, stars, created_at) values (u_amelk, r_couscous, 5, now() - interval '200 hours') on conflict do nothing;
  insert into public.comments (user_id, recipe_id, content, photo_dish, created_at) values (u_karimcooks, r_lentil, 'My go-to end-of-month dinner.', null, now() - interval '90 hours');
  insert into public.ratings (user_id, recipe_id, stars, created_at) values (u_karimcooks, r_lentil, 5, now() - interval '90 hours') on conflict do nothing;

  insert into public.favorites (user_id, recipe_id) values (u_karimcooks, r_brik), (u_karimcooks, r_lentil), (u_karimcooks, r_couscous);
  insert into public.follows (follower_id, followee_id) values (u_yassinem, u_karimcooks), (u_amelk, u_karimcooks), (u_yasmines, u_karimcooks), (u_amenik, u_karimcooks), (u_karimcooks, u_amelk), (u_karimcooks, u_yasmines);
  insert into public.fridge_items (user_id, ingredient_id) select u_karimcooks, id from public.ingredients where key in ('eggs','tomato','garlic','harissa','olive oil','onion','pasta','lemon','bread','cumin');
  insert into public.meal_plan_entries (user_id, recipe_id, day, meal_type, servings) values
    (u_karimcooks, r_lentil, monday, 'LUNCH', 2), (u_karimcooks, r_pasta, monday + 2, 'DINNER', 2), (u_karimcooks, r_mechouia, monday + 3, 'LUNCH', 2),
    (u_karimcooks, r_lablabi, monday + 5, 'LUNCH', 2), (u_karimcooks, r_ojja, monday + 5, 'DINNER', 2), (u_karimcooks, r_couscous, monday + 6, 'LUNCH', 2);
  insert into public.notifications (user_id, type, title, body, link, read, created_at) values
    (u_karimcooks, 'NEW_COMMENT', 'Amel K. commented on your Lablabi', '“Made it this morning with my roommates — the soaked bread trick is everything.”', '/reviews/' || r_lablabi, false, now() - interval '12 minutes'),
    (u_karimcooks, 'STEP_TIMER', 'Timer done', 'Step 1: the chickpeas are ready.', '/recipe/' || r_lablabi, false, now() - interval '40 minutes'),
    (u_karimcooks, 'SHOPPING_REMINDER', 'Shopping day!', 'Items are waiting on your list. Monoprix El Ghazela is open until 21:00.', '/kitchen?tab=planner', true, now() - interval '10 hours'),
    (u_karimcooks, 'NEW_FOLLOWER', 'Yassine M. started following you', 'Say hi and check his Sfaxian couscous.', '/recipe/' || r_couscous, true, now() - interval '2 days'),
    (u_karimcooks, 'NEW_RATING', 'Your Lablabi reached 100 ratings', 'Bravo, chef!', '/reviews/' || r_lablabi, true, now() - interval '4 days');
end $$;

drop function public.cookly_seed_user(text, text, text, text, text, text, text);

-- ---------- 8. notifications created by the database (SD3: trigger → notify the author) ----------
create or replace function public.notify_on_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare rec record; who text;
begin
  select r.owner_id, r.title, p.alerts into rec from recipes r join profiles p on p.id = r.owner_id where r.id = new.recipe_id;
  if rec.owner_id is null or rec.owner_id = new.user_id or not rec.alerts then return new; end if;
  select display_name into who from profiles where id = new.user_id;
  insert into notifications (user_id, type, title, body, link)
  values (rec.owner_id, 'NEW_COMMENT', who || ' commented on your ' || rec.title, '“' || left(new.content, 90) || '”', '/reviews/' || new.recipe_id);
  return new;
end $$;
create trigger comments_notify after insert on public.comments for each row execute function public.notify_on_comment();

create or replace function public.notify_on_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare rec record; who text;
begin
  select r.owner_id, r.title, p.alerts into rec from recipes r join profiles p on p.id = r.owner_id where r.id = new.recipe_id;
  if rec.owner_id is null or rec.owner_id = new.user_id or not rec.alerts then return new; end if;
  select display_name into who from profiles where id = new.user_id;
  insert into notifications (user_id, type, title, body, link)
  values (rec.owner_id, 'NEW_RATING', who || ' rated your ' || rec.title, repeat('★', new.stars), '/reviews/' || new.recipe_id);
  return new;
end $$;
create trigger ratings_notify after insert on public.ratings for each row execute function public.notify_on_rating();

create or replace function public.notify_on_follow() returns trigger
language plpgsql security definer set search_path = public as $$
declare who text;
begin
  select display_name into who from profiles where id = new.follower_id;
  insert into notifications (user_id, type, title, body) values (new.followee_id, 'NEW_FOLLOWER', who || ' started following you', 'Check their recipes on Cookly.');
  return new;
end $$;
create trigger follows_notify after insert on public.follows for each row execute function public.notify_on_follow();

-- ---------- 9. accounts created before this script get a profile too ----------
insert into public.profiles (id, username, display_name)
select u.id, 'cook_' || left(u.id::text, 8), coalesce(split_part(u.email, '@', 1), 'cook')
from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id);

-- done ✔  Check: Table Editor → recipes should list 8 recipes.
