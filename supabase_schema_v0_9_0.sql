-- 연지 (Yeonji) v0.9.0 Supabase Schema
create table if not exists public.nodes (
  id text primary key,
  origin_lang text not null default 'ko',
  disambiguation text not null default '',
  aliases jsonb not null default '[]'::jsonb,
  labels jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.ck_entries (
  id text primary key,
  a_node text not null references public.nodes(id),
  m_node text not null references public.nodes(id),
  b_node text not null references public.nodes(id),
  hook text not null default '',
  hint text not null default '',
  story text not null default '',
  author_id text,
  author text not null default '익명',
  author_level int not null default 1,
  likes int not null default 0,
  dislikes int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.ck_comments (
  id bigserial primary key,
  ck_id text not null references public.ck_entries(id) on delete cascade,
  author_id text,
  author text not null default '방문자',
  author_level int not null default 1,
  verified boolean not null default false,
  text text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.vault_items (
  user_key text not null,
  ck_id text not null references public.ck_entries(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_key, ck_id)
);

-- 초기 테스트용 RLS 정책 (운영 시 Auth 기반으로 좁히세요)
alter table public.nodes enable row level security;
alter table public.ck_entries enable row level security;
alter table public.ck_comments enable row level security;
alter table public.vault_items enable row level security;

create policy "nodes_all_temp" on public.nodes for all using (true) with check (true);
create policy "ck_entries_all_temp" on public.ck_entries for all using (true) with check (true);
create policy "ck_comments_all_temp" on public.ck_comments for all using (true) with check (true);
create policy "vault_items_all_temp" on public.vault_items for all using (true) with check (true);
