-- Madani Memorial Public School ERP (mmpsnagora.in)
-- Run this SQL ONCE in Supabase -> SQL Editor -> New Query -> Run

create table if not exists public.mmps_erp_modules (
  doc_id text primary key,
  school_id text not null default 'mmps_nagora',
  module_id text not null,
  payload jsonb not null default '{}'::jsonb,
  updated_at_ms bigint not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_mmps_erp_modules_school
  on public.mmps_erp_modules (school_id);

create table if not exists public.mmps_erp_media (
  media_id text primary key,
  school_id text not null default 'mmps_nagora',
  entity_type text not null default 'STUDENT',
  entity_key text not null default '',
  data_uri text not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_mmps_erp_media_school
  on public.mmps_erp_media (school_id);

alter table public.mmps_erp_modules enable row level security;
alter table public.mmps_erp_media enable row level security;

grant usage on schema public to anon, authenticated;
grant all on table public.mmps_erp_modules to anon, authenticated;
grant all on table public.mmps_erp_media to anon, authenticated;

drop policy if exists "mmps_modules_access" on public.mmps_erp_modules;
create policy "mmps_modules_access"
  on public.mmps_erp_modules
  for all
  to anon, authenticated
  using (school_id = 'mmps_nagora' or school_id like 'sch_%')
  with check (school_id = 'mmps_nagora' or school_id like 'sch_%');

drop policy if exists "mmps_media_access" on public.mmps_erp_media;
create policy "mmps_media_access"
  on public.mmps_erp_media
  for all
  to anon, authenticated
  using (school_id = 'mmps_nagora' or school_id like 'sch_%')
  with check (school_id = 'mmps_nagora' or school_id like 'sch_%');

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'mmps_erp_modules'
  ) then
    alter publication supabase_realtime add table public.mmps_erp_modules;
  end if;
end $$;
