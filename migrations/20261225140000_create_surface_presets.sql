-- Amplify Gen 3 Managed Postgres migration: Cloud Surface Preset Gallery
-- Table lives in public schema with explicit grants and Row Level Security (RLS).

create table public.surface_presets (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,47}$'),
  title text not null check (char_length(trim(title)) between 2 and 64),
  author_name text not null default 'Anonymous' check (char_length(trim(author_name)) between 1 and 32),
  note text not null default '' check (char_length(note) <= 200),
  theme text not null default 'light' check (theme in ('light', 'dark')),
  state_query text not null check (char_length(state_query) between 10 and 1200),
  preview_meta jsonb not null default '{}'::jsonb,
  likes_count integer not null default 0 check (likes_count >= 0 and likes_count <= 100000),
  created_at timestamptz not null default now()
);

create index surface_presets_created_at_idx on public.surface_presets (created_at desc);
create index surface_presets_likes_idx on public.surface_presets (likes_count desc, created_at desc);

alter table public.surface_presets enable row level security;

-- Public community preset gallery: anyone may browse and publish recipes,
-- and column-level UPDATE grant restricts anonymous updates strictly to likes_count.
grant select, insert on public.surface_presets to anon, authenticated;
grant update (likes_count) on public.surface_presets to anon, authenticated;

create policy "public_read_surface_presets"
  on public.surface_presets
  for select
  to anon, authenticated
  using (true);

create policy "public_insert_surface_presets"
  on public.surface_presets
  for insert
  to anon, authenticated
  with check (
    char_length(trim(title)) between 2 and 64
    and char_length(state_query) between 10 and 1200
    and likes_count = 0
  );

create policy "public_upvote_surface_presets"
  on public.surface_presets
  for update
  to anon, authenticated
  using (true)
  with check (likes_count >= 0 and likes_count <= 100000);
