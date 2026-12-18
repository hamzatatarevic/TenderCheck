create table if not exists public.tenders (
 id uuid primary key, revision integer not null, payload jsonb not null
);
alter table public.tenders enable row level security;
revoke all on public.tenders from public, anon, authenticated;
grant select, insert, update on public.tenders to service_role;
