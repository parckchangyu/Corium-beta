-- Additive, isolated from authoritative online matches, rewards and wallets.
-- Only the authenticated server broker writes these client-reported observations.
create table public.beta_lab_access(
 singleton boolean primary key default true check(singleton),
 owner uuid references auth.users(id) on delete set null,
 claim_hash text, expires_at timestamptz, pin_hash text not null,
 session_hash text, session_expires timestamptz
);
create table public.beta_lab_gates(
 bucket text primary key, opens timestamptz not null, hits integer not null
);
create table public.beta_observations(
 player uuid not null references auth.users(id) on delete cascade,
 battle uuid not null,
 build text not null check(length(build)<=80),
 stage smallint not null check(stage between 1 and 999),
 faction text not null, enemy text not null,
 round smallint not null check(round between 1 and 99),
 status text not null check(status in ('playing','win','loss','draw','left')),
 seq integer not null check(seq between 1 and 10000),
 consent boolean not null default false,
 sample jsonb, summary jsonb not null,
 started_at timestamptz not null default now(), seen_at timestamptz not null default now(),
 primary key(player,battle)
);
create index beta_recent on public.beta_observations(seen_at desc);
create index beta_training on public.beta_observations(build,seen_at desc) where consent is true;
create table public.beta_experiments(
 id uuid default gen_random_uuid() primary key,
 created_at timestamptz default now() not null, build text not null,
 kind text not null check(kind in ('simulation','patch','network')),
 data jsonb not null check(octet_length(data::text)<2000000)
);
create index beta_experiment_type on public.beta_experiments(kind,build,created_at desc);
do $$ declare n text; begin
 foreach n in array array['beta_lab_access','beta_lab_gates','beta_observations','beta_experiments'] loop
  execute format('alter table public.%I enable row level security',n);
  execute format('revoke all on table public.%I from public,anon,authenticated',n);
  execute format('grant select,insert,update,delete on table public.%I to service_role',n);
 end loop;
end $$;
create function public.beta_gate(k text, lim int, seconds int) returns boolean
language plpgsql security invoker set search_path='' as $$
declare n int;
begin
 insert into public.beta_lab_gates as g values(k,now(),1) on conflict(bucket)
 do update set hits=case when g.opens<now()-make_interval(secs=>seconds) then 1 else g.hits+1 end,
 opens=case when g.opens<now()-make_interval(secs=>seconds) then now() else g.opens end returning hits into n;
 if random()<.03 then
   delete from public.beta_lab_gates where opens<now()-interval '1 day';
   delete from public.beta_observations where seen_at<now()-interval '30 days';
 end if;
 return n<=lim;
end $$;
create function public.beta_ingest(p uuid, r jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
begin
 insert into public.beta_observations as o(player,battle,build,stage,faction,enemy,round,status,seq,consent,sample,summary)
 values(p,(r->>'id')::uuid,r->>'build',(r->>'stage')::int,r->>'faction',r->>'enemy',
 (r->>'round')::int,r->>'status',(r->>'seq')::int,(r->>'consent')::boolean,r->'sample',r->'summary')
 on conflict(player,battle) do update set round=excluded.round,status=excluded.status,
 seq=excluded.seq,seen_at=now(),consent=o.consent and excluded.consent,
 sample=case when o.consent and excluded.consent then coalesce(o.sample,excluded.sample) else null end, summary=excluded.summary
 where o.status='playing' and o.build=excluded.build and o.stage=excluded.stage and
 o.faction=excluded.faction and o.enemy=excluded.enemy and o.seq<excluded.seq and o.round<=excluded.round;
 return found;
end $$;
revoke all on function public.beta_gate(text,int,int), public.beta_ingest(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.beta_gate(text,int,int), public.beta_ingest(uuid,jsonb) to service_role;
-- A beta campaign save is not a wallet or proof of online match results.
create table public.beta_campaign_saves (
 player uuid primary key references auth.users(id) on delete cascade,
 revision integer not null default 1,
 progress jsonb not null check(jsonb_typeof(progress)='object' and octet_length(progress::text)<1600000),
 updated_at timestamptz not null default now()
);
alter table public.beta_campaign_saves enable row level security;
revoke all on public.beta_campaign_saves from public,anon,authenticated;
grant select,insert,update,delete on public.beta_campaign_saves to service_role;
