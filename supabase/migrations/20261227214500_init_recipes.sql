-- =============================================================================
-- YummyRecipes — Initial Migration (Single-User Private Edition)
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Recipes
-- -----------------------------------------------------------------------------
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null,
  description text,
  source_url text,
  image_url text,
  prep_minutes integer,
  cook_minutes integer,
  servings integer,
  tags text[] not null default '{}',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recipes_user_id on public.recipes (user_id);
create index if not exists idx_recipes_tags on public.recipes using gin (tags);

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_recipes_updated_at on public.recipes;
create trigger trg_recipes_updated_at
  before update on public.recipes
  for each row execute function public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Recipe Ingredients
-- -----------------------------------------------------------------------------
create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  position integer not null default 0,
  raw_text text not null,
  amount text,
  unit text,
  item text not null,
  aisle_category text not null default 'שונות'
);

create index if not exists idx_recipe_ingredients_recipe_id on public.recipe_ingredients (recipe_id);
create index if not exists idx_recipe_ingredients_user_id on public.recipe_ingredients (user_id);

-- -----------------------------------------------------------------------------
-- 3. Recipe Steps
-- -----------------------------------------------------------------------------
create table if not exists public.recipe_steps (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  step_number integer not null,
  instruction text not null,
  duration_minutes integer
);

create index if not exists idx_recipe_steps_recipe_id on public.recipe_steps (recipe_id);
create index if not exists idx_recipe_steps_user_id on public.recipe_steps (user_id);

-- -----------------------------------------------------------------------------
-- 4. Shopping List Items
-- -----------------------------------------------------------------------------
create table if not exists public.shopping_list_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  item text not null,
  amount text,
  unit text,
  aisle_category text not null default 'שונות',
  checked boolean not null default false,
  recipe_id uuid references public.recipes (id) on delete set null,
  recipe_title text,
  created_at timestamptz not null default now()
);

create index if not exists idx_shopping_list_user_id on public.shopping_list_items (user_id);
create index if not exists idx_shopping_list_recipe_id on public.shopping_list_items (recipe_id);

-- -----------------------------------------------------------------------------
-- 5. Row Level Security (strict private access per authenticated user)
-- -----------------------------------------------------------------------------
alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.recipe_steps enable row level security;
alter table public.shopping_list_items enable row level security;

-- Recipes policies
drop policy if exists "Users manage own recipes" on public.recipes;
drop policy if exists "recipes_select_own" on public.recipes;
drop policy if exists "recipes_insert_own" on public.recipes;
drop policy if exists "recipes_update_own" on public.recipes;
drop policy if exists "recipes_delete_own" on public.recipes;

create policy "recipes_select_own" on public.recipes
  for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "recipes_insert_own" on public.recipes
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "recipes_update_own" on public.recipes
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "recipes_delete_own" on public.recipes
  for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- Recipe ingredients policies
drop policy if exists "Users manage own ingredients" on public.recipe_ingredients;
drop policy if exists "recipe_ingredients_select_own" on public.recipe_ingredients;
drop policy if exists "recipe_ingredients_insert_own" on public.recipe_ingredients;
drop policy if exists "recipe_ingredients_update_own" on public.recipe_ingredients;
drop policy if exists "recipe_ingredients_delete_own" on public.recipe_ingredients;

create policy "recipe_ingredients_select_own" on public.recipe_ingredients
  for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "recipe_ingredients_insert_own" on public.recipe_ingredients
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "recipe_ingredients_update_own" on public.recipe_ingredients
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "recipe_ingredients_delete_own" on public.recipe_ingredients
  for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- Recipe steps policies
drop policy if exists "Users manage own steps" on public.recipe_steps;
drop policy if exists "recipe_steps_select_own" on public.recipe_steps;
drop policy if exists "recipe_steps_insert_own" on public.recipe_steps;
drop policy if exists "recipe_steps_update_own" on public.recipe_steps;
drop policy if exists "recipe_steps_delete_own" on public.recipe_steps;

create policy "recipe_steps_select_own" on public.recipe_steps
  for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "recipe_steps_insert_own" on public.recipe_steps
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "recipe_steps_update_own" on public.recipe_steps
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "recipe_steps_delete_own" on public.recipe_steps
  for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- Shopping list items policies
drop policy if exists "Users manage own shopping list" on public.shopping_list_items;
drop policy if exists "shopping_list_select_own" on public.shopping_list_items;
drop policy if exists "shopping_list_insert_own" on public.shopping_list_items;
drop policy if exists "shopping_list_update_own" on public.shopping_list_items;
drop policy if exists "shopping_list_delete_own" on public.shopping_list_items;

create policy "shopping_list_select_own" on public.shopping_list_items
  for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "shopping_list_insert_own" on public.shopping_list_items
  for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "shopping_list_update_own" on public.shopping_list_items
  for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "shopping_list_delete_own" on public.shopping_list_items
  for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- -----------------------------------------------------------------------------
-- 6. Storage Bucket for Recipe Photos & Screenshots
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('recipe-images', 'recipe-images', true)
on conflict (id) do nothing;

drop policy if exists "Public read recipe images" on storage.objects;
drop policy if exists "Users upload own recipe images" on storage.objects;
drop policy if exists "Users update own recipe images" on storage.objects;
drop policy if exists "Users delete own recipe images" on storage.objects;

create policy "Public read recipe images" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'recipe-images');

create policy "Users upload own recipe images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'recipe-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Users update own recipe images" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'recipe-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  )
  with check (
    bucket_id = 'recipe-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

create policy "Users delete own recipe images" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'recipe-images'
    and (select auth.uid())::text = (storage.foldername(name))[1]
  );

-- -----------------------------------------------------------------------------
-- 7. Realtime for Shopping List (idempotent)
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'shopping_list_items'
  ) then
    alter publication supabase_realtime add table public.shopping_list_items;
  end if;
end $$;
