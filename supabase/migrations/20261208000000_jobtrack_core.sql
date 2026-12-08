-- JobTrack database (Supabase project "Oak & Stone Client Apps").
-- Applied 2026-12-08. Run in the Supabase SQL editor to recreate it in a new project.
--
-- One shared database for every client company. Every row carries company_id;
-- row-level security keeps companies apart and keeps money (prices, receipts,
-- other people's pay) away from workers.

create schema if not exists private;
grant usage on schema private to authenticated;

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  brand_color text not null default '#0e5a6b',
  accent_color text not null default '#f2a33a',
  font text not null default 'Inter',
  categories text[] not null default array['Materials & Parts','Fixtures','Tools','Equipment Rental','Fuel & Travel','Permits & Fees','Subcontractor','Dump/Disposal','Other'],
  created_at timestamptz not null default now()
);

create table public.members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  role text not null check (role in ('owner','worker')),
  name text not null default '',
  email text not null default '',
  created_at timestamptz not null default now()
);
create index members_company_idx on public.members(company_id);

create table public.workers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  rate numeric(10,2) not null check (rate >= 0),
  archived boolean not null default false,
  user_id uuid unique references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (id, company_id)
);
create index workers_company_idx on public.workers(company_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  email text not null check (email = lower(email)),
  role text not null default 'worker' check (role in ('owner','worker')),
  worker_id uuid references public.workers(id) on delete cascade,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (company_id, email)
);
create index invites_email_idx on public.invites(email);
create index invites_worker_idx on public.invites(worker_id);

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  customer text not null default '',
  address text not null default '',
  status text not null default 'active' check (status in ('active','done')),
  created_at timestamptz not null default now(),
  unique (id, company_id)
);
create index jobs_company_idx on public.jobs(company_id);

-- Price lives in its own owner-only table so workers can see jobs but never the money.
create table public.job_prices (
  job_id uuid primary key,
  company_id uuid not null,
  price numeric(12,2) not null default 0 check (price >= 0),
  foreign key (job_id, company_id) references public.jobs(id, company_id) on delete cascade
);
create index job_prices_company_idx on public.job_prices(company_id);

create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  job_id uuid not null,
  vendor text not null default '',
  date date not null,
  total numeric(12,2) not null,
  tax numeric(12,2) not null default 0,
  category text not null,
  splits jsonb,
  line_items jsonb,
  note text,
  image_path text,
  created_at timestamptz not null default now(),
  foreign key (job_id, company_id) references public.jobs(id, company_id) on delete cascade
);
create index receipts_company_idx on public.receipts(company_id);
create index receipts_job_idx on public.receipts(job_id, company_id);

create table public.hours (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  worker_id uuid not null,
  job_id uuid not null,
  date date not null,
  hours numeric(5,2) not null check (hours > 0 and hours <= 24),
  rate numeric(10,2) not null check (rate >= 0),
  note text,
  created_at timestamptz not null default now(),
  foreign key (job_id, company_id) references public.jobs(id, company_id) on delete cascade,
  foreign key (worker_id, company_id) references public.workers(id, company_id) on delete cascade
);
create index hours_company_idx on public.hours(company_id);
create index hours_job_idx on public.hours(job_id, company_id);
create index hours_worker_idx on public.hours(worker_id, company_id);

-- ---------- helper functions (private schema: not callable through the API) ----------
create or replace function private.my_company() returns uuid
language sql stable security definer set search_path = '' as $$
  select company_id from public.members where user_id = (select auth.uid())
$$;

create or replace function private.is_owner(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members
    where user_id = (select auth.uid()) and company_id = c and role = 'owner')
$$;

create or replace function private.is_member(c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members
    where user_id = (select auth.uid()) and company_id = c)
$$;

create or replace function private.my_worker_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.workers where user_id = (select auth.uid()) and not archived
$$;

grant execute on all functions in schema private to authenticated;

-- ---------- row level security ----------
alter table public.companies enable row level security;
alter table public.members enable row level security;
alter table public.workers enable row level security;
alter table public.invites enable row level security;
alter table public.jobs enable row level security;
alter table public.job_prices enable row level security;
alter table public.receipts enable row level security;
alter table public.hours enable row level security;

create policy "members read own company" on public.companies for select to authenticated
  using ((select private.is_member(id)));
create policy "owners update company" on public.companies for update to authenticated
  using ((select private.is_owner(id))) with check ((select private.is_owner(id)));

create policy "read self or owner reads team" on public.members for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_owner(company_id)));
create policy "owner updates team" on public.members for update to authenticated
  using ((select private.is_owner(company_id))) with check ((select private.is_owner(company_id)));
create policy "owner removes others" on public.members for delete to authenticated
  using ((select private.is_owner(company_id)) and user_id <> (select auth.uid()));

create policy "owner or self reads workers" on public.workers for select to authenticated
  using ((select private.is_owner(company_id)) or user_id = (select auth.uid()));
create policy "owner writes workers" on public.workers for all to authenticated
  using ((select private.is_owner(company_id))) with check ((select private.is_owner(company_id)));

create policy "owner manages invites" on public.invites for all to authenticated
  using ((select private.is_owner(company_id))) with check ((select private.is_owner(company_id)));

create policy "owner reads all jobs, workers read active" on public.jobs for select to authenticated
  using ((select private.is_owner(company_id)) or ((select private.is_member(company_id)) and status = 'active'));
create policy "owner writes jobs" on public.jobs for all to authenticated
  using ((select private.is_owner(company_id))) with check ((select private.is_owner(company_id)));

create policy "owner only prices" on public.job_prices for all to authenticated
  using ((select private.is_owner(company_id))) with check ((select private.is_owner(company_id)));

create policy "owner only receipts" on public.receipts for all to authenticated
  using ((select private.is_owner(company_id))) with check ((select private.is_owner(company_id)));

create policy "owner reads all hours, worker reads own" on public.hours for select to authenticated
  using ((select private.is_owner(company_id)) or worker_id = (select private.my_worker_id()));
create policy "owner or own worker adds hours" on public.hours for insert to authenticated
  with check (
    (select private.is_owner(company_id))
    or (worker_id = (select private.my_worker_id())
        and exists (select 1 from public.jobs j where j.id = job_id and j.company_id = hours.company_id and j.status = 'active'))
  );
create policy "owner or own worker edits hours" on public.hours for update to authenticated
  using ((select private.is_owner(company_id)) or worker_id = (select private.my_worker_id()))
  with check (
    (select private.is_owner(company_id))
    or (worker_id = (select private.my_worker_id())
        and exists (select 1 from public.jobs j where j.id = job_id and j.company_id = hours.company_id and j.status = 'active'))
  );
create policy "owner or own worker deletes hours" on public.hours for delete to authenticated
  using ((select private.is_owner(company_id)) or worker_id = (select private.my_worker_id()));

-- Workers can't set their own pay: their entries always use their rate on file.
create or replace function private.hours_rate_guard() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner(new.company_id) then
    if tg_op = 'INSERT' then
      new.rate := (select w.rate from public.workers w where w.id = new.worker_id);
    else
      new.rate := old.rate;
      new.worker_id := old.worker_id;
    end if;
  end if;
  return new;
end $$;
create trigger hours_rate_guard before insert or update on public.hours
  for each row execute function private.hours_rate_guard();

-- ---------- sign-up wiring ----------
-- New login: if an invite exists for their email, join that company;
-- otherwise, if they signed up with a company name, create it and make them owner.
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  inv public.invites%rowtype;
  new_company uuid;
  display_name text := coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(new.email, '@', 1));
begin
  select * into inv from public.invites
    where email = lower(new.email) and accepted_at is null
    order by created_at desc limit 1;
  if found then
    insert into public.members (user_id, company_id, role, name, email)
      values (new.id, inv.company_id, inv.role, display_name, lower(new.email));
    if inv.worker_id is not null then
      update public.workers set user_id = new.id where id = inv.worker_id;
      update public.members set name = (select w.name from public.workers w where w.id = inv.worker_id) where user_id = new.id;
    end if;
    update public.invites set accepted_at = now() where id = inv.id;
  elsif coalesce(new.raw_user_meta_data->>'company_name', '') <> '' then
    insert into public.companies (name) values (new.raw_user_meta_data->>'company_name') returning id into new_company;
    insert into public.members (user_id, company_id, role, name, email)
      values (new.id, new_company, 'owner', display_name, lower(new.email));
  end if;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------- API grants ----------
revoke all on public.companies, public.members, public.workers, public.invites, public.jobs, public.job_prices, public.receipts, public.hours from anon;
grant select, insert, update, delete on public.companies, public.members, public.workers, public.invites, public.jobs, public.job_prices, public.receipts, public.hours to authenticated;

-- ---------- receipt photos (private bucket, one folder per company) ----------
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false)
  on conflict (id) do nothing;
create policy "owners read receipt photos" on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_company())::text
         and (select private.is_owner(private.my_company())));
create policy "owners upload receipt photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_company())::text
         and (select private.is_owner(private.my_company())));
create policy "owners replace receipt photos" on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_company())::text
         and (select private.is_owner(private.my_company())))
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_company())::text
         and (select private.is_owner(private.my_company())));
create policy "owners delete receipt photos" on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select private.my_company())::text
         and (select private.is_owner(private.my_company())));
