-- CORIUM online BETA foundation. Source: 91cbd7290211028d8ad340ec753d27b61939be2d.
-- All game writes are trusted server operations. Client reads are owner-only.
create table public.player_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.elite_catalog (
  elite_id text primary key check (elite_id ~ '^[A-Z][0-9]{2}$'),
  faction text not null check (faction in ('union','black_comet','astra')),
  display_name text not null,
  starter boolean not null default false
);
insert into public.elite_catalog(elite_id,faction,display_name,starter) values
('U01','union','존 머서',true),
('U02','union','아다 오코예',false),
('U03','union','서진혁',false),
('U04','union','나디아 누르',false),
('U05','union','루카스 리마',false),
('U06','union','후지타 나오',true),
('U07','union','아르준 메논',false),
('U08','union','잉가 달',false),
('U09','union','클라라 볼프',false),
('U10','union','마테오 레온',true),
('U11','union','린 메이전',false),
('U12','union','사미르 알리',false),
('U13','union','니아 키마니',false),
('U14','union','파리드 아민',false),
('U15','union','알마 세라노',true),
('U16','union','쩐 민득',false),
('U17','union','노라 베넷',true),
('U18','union','엘리 아사레',false),
('U19','union','마르타 노박',false),
('U20','union','뤼크 모렐',false),
('B01','black_comet','통뼈',true),
('B02','black_comet','누더기',false),
('B03','black_comet','콧김',false),
('B04','black_comet','큰입',false),
('B05','black_comet','왕손',false),
('B06','black_comet','히죽',true),
('B07','black_comet','장다리',false),
('B08','black_comet','성깔',false),
('B09','black_comet','돌부처',false),
('B10','black_comet','납작코',false),
('B11','black_comet','뻥쟁이',false),
('B12','black_comet','까칠',true),
('B13','black_comet','거머리',false),
('B14','black_comet','잔챙이',false),
('B15','black_comet','입방정',true),
('B16','black_comet','뺀질이',false),
('B17','black_comet','잔소리',true),
('B18','black_comet','약팔이',false),
('B19','black_comet','딴죽',false),
('B20','black_comet','짠돌이',false),
('A01','astra','아르바녹',true),
('A02','astra','베실리아',false),
('A03','astra','오르사네온',false),
('A04','astra','세르카엘',false),
('A05','astra','루네비르',false),
('A06','astra','타르마에스',false),
('A07','astra','이브락',true),
('A08','astra','나이세라',false),
('A09','astra','엘루미안',false),
('A10','astra','바르카논',false),
('A11','astra','시아레트',true),
('A12','astra','노르에실',false),
('A13','astra','메르바인',false),
('A14','astra','에사리엘',false),
('A15','astra','카르에바',false),
('A16','astra','로에니크',true),
('A17','astra','아일메라',true),
('A18','astra','벨루가스',false),
('A19','astra','이오베나',false),
('A20','astra','테라비온',false);
create table public.player_wallets (
  user_id uuid primary key references public.player_profiles(user_id) on delete cascade,
  credits bigint not null default 0 check (credits >= 0),
  updated_at timestamptz not null default now()
);
create table public.player_elites (
  user_id uuid not null references public.player_profiles(user_id) on delete cascade,
  elite_id text not null references public.elite_catalog(elite_id),
  level smallint not null default 1 check (level between 1 and 30),
  tier smallint not null default 1 check (tier between 1 and 5),
  shards integer not null default 0 check (shards >= 0),
  acquired_at timestamptz not null default now(),
  primary key(user_id,elite_id)
);
create table public.player_squads (
  user_id uuid not null references public.player_profiles(user_id) on delete cascade,
  faction text not null check (faction in ('union','black_comet','astra')),
  slot smallint not null check (slot between 1 and 3),
  display_name text not null check (char_length(display_name) between 1 and 24),
  updated_at timestamptz not null default now(),
  primary key(user_id,faction,slot)
);
create table public.squad_members (
  user_id uuid not null,
  faction text not null,
  slot smallint not null,
  position smallint not null check (position between 1 and 5),
  elite_id text not null,
  primary key(user_id,faction,slot,position),
  unique(user_id,faction,slot,elite_id),
  foreign key(user_id,faction,slot) references public.player_squads(user_id,faction,slot) on delete cascade,
  foreign key(user_id,elite_id) references public.player_elites(user_id,elite_id) on delete cascade
);
create table public.campaign_progress (
  user_id uuid not null references public.player_profiles(user_id) on delete cascade,
  season_id text not null check (season_id ~ '^s[1-9][0-9]{0,3}$'),
  stage_id integer not null check (stage_id between 1 and 999),
  clears integer not null default 0 check (clears >= 0),
  first_clear_at timestamptz,
  last_clear_at timestamptz,
  primary key(user_id,season_id,stage_id),
  check ((clears = 0 and first_clear_at is null and last_clear_at is null) or
         (clears > 0 and first_clear_at is not null and last_clear_at >= first_clear_at))
);
create table public.player_archive (
  user_id uuid not null references public.player_profiles(user_id) on delete cascade,
  season_id text not null check (season_id ~ '^s[1-9][0-9]{0,3}$'),
  record_id text not null check (char_length(record_id) between 1 and 100),
  unlocked_at timestamptz not null default now(),
  read_at timestamptz,
  primary key(user_id,season_id,record_id)
);
create table public.matches (
  match_id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('campaign','ai_battle','friend_match','simulation')),
  status text not null default 'created' check (status in ('created','running','completed','aborted')),
  engine_version text not null,
  balance_version text not null,
  season_id text not null,
  stage_id integer not null check (stage_id between 1 and 999),
  seed bigint not null check (seed between 0 and 4294967295),
  initial_state jsonb not null default '{}'::jsonb check (jsonb_typeof(initial_state)='object'),
  verification text not null default 'unverified' check (verification in ('unverified','server_verified','simulation')),
  winner_seat smallint check (winner_seat in (0,1)),
  end_reason text,
  rounds integer check (rounds >= 0),
  duration_ms bigint check (duration_ms >= 0),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  check (status <> 'completed' or (finished_at is not null and end_reason is not null)),
  check (status in ('completed','aborted') or (winner_seat is null and finished_at is null)),
  check (verification <> 'simulation' or mode='simulation'),
  check (mode <> 'simulation' or verification <> 'server_verified')
);
create table public.match_players (
  match_id uuid not null references public.matches(match_id) on delete cascade,
  seat smallint not null check (seat in (0,1)),
  user_id uuid references public.player_profiles(user_id) on delete set null,
  actor_type text not null check (actor_type in ('human','ai')),
  faction text not null check (faction in ('union','black_comet','astra')),
  lineup_snapshot jsonb not null check (jsonb_typeof(lineup_snapshot)='array' and jsonb_array_length(lineup_snapshot) between 1 and 5),
  ai_difficulty text,
  result text check (result in ('win','loss','draw','aborted')),
  metrics jsonb not null default '{}'::jsonb check (jsonb_typeof(metrics)='object'),
  primary key(match_id,seat),
  unique(match_id,user_id),
  check (actor_type='human' or user_id is null)
);
create table public.match_events (
  match_id uuid not null references public.matches(match_id) on delete cascade,
  seq bigint not null check (seq>=0),
  tick bigint not null check (tick>=0),
  round_no integer not null check (round_no>=0),
  phase text not null check (phase in ('setup','command','action','ended')),
  actor_seat smallint check (actor_seat in (0,1)),
  event_type text not null check (char_length(event_type) between 1 and 80),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=32768),
  primary key(match_id,seq),
  foreign key(match_id,actor_seat) references public.match_players(match_id,seat)
);
create table public.match_checkpoints (
  match_id uuid not null references public.matches(match_id) on delete cascade,
  tick bigint not null check (tick>=0),
  last_event_seq bigint not null check (last_event_seq>=-1),
  state jsonb not null check (jsonb_typeof(state)='object'),
  state_hash text not null check (state_hash ~ '^[0-9a-f]{64}$'),
  primary key(match_id,tick)
);
create table public.wallet_ledger (
  entry_id bigint generated always as identity primary key,
  user_id uuid not null references public.player_profiles(user_id) on delete cascade,
  delta bigint not null check (delta<>0),
  reason text not null check (reason in ('starter','match_reward','recruitment','growth','refund','admin_adjustment')),
  match_id uuid references public.matches(match_id),
  operation_key text not null check (char_length(operation_key) between 1 and 120),
  created_at timestamptz not null default now(),
  unique(user_id,operation_key),
  check ((reason='match_reward' and match_id is not null and delta>0) or (reason<>'match_reward' and match_id is null))
);
create unique index wallet_single_match_reward on public.wallet_ledger(user_id,match_id) where reason='match_reward';
create table public.friend_rooms (
  room_id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.player_profiles(user_id) on delete cascade,
  guest_id uuid references public.player_profiles(user_id) on delete cascade,
  invite_hash text not null unique check (invite_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'open' check (status in ('open','ready','started','closed')),
  match_id uuid unique references public.matches(match_id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (guest_id is null or host_id<>guest_id),
  check (expires_at>created_at)
);
create index player_elites_catalog_idx on public.player_elites(elite_id);
create index squad_members_ownership_idx on public.squad_members(user_id,elite_id);
create index matches_mode_version_idx on public.matches(mode,balance_version,created_at desc);
create index match_players_user_idx on public.match_players(user_id,match_id);
create index wallet_ledger_match_idx on public.wallet_ledger(match_id);
create index friend_rooms_host_idx on public.friend_rooms(host_id);
create index friend_rooms_guest_idx on public.friend_rooms(guest_id);
-- Revoke any default client grants before selective read-only access.
do $$
declare t text;
begin
  foreach t in array array['player_profiles','elite_catalog','player_wallets','player_elites','player_squads','squad_members','campaign_progress','player_archive','matches','match_players','match_events','match_checkpoints','wallet_ledger','friend_rooms'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all privileges on table public.%I from public,anon,authenticated',t);
    execute format('grant select,insert,update,delete on table public.%I to service_role',t);
  end loop;
  foreach t in array array['player_profiles','player_wallets','player_elites','player_squads','squad_members','campaign_progress','player_archive','wallet_ledger','match_players'] loop
    execute format('grant select on table public.%I to authenticated',t);
    execute format('create policy own_read on public.%I for select to authenticated using ((select auth.uid())=user_id)',t);
  end loop;
end $$;
grant select on public.elite_catalog to authenticated;
create policy catalog_read on public.elite_catalog for select to authenticated using (true);
revoke all on sequence public.wallet_ledger_entry_id_seq from public,anon,authenticated;
grant usage,select on sequence public.wallet_ledger_entry_id_seq to service_role;
-- Atomic, server-only bootstrap. No browser can give itself credits or unlocks.
create function public.corium_initialize_player(p_user_id uuid,p_display_name text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  insert into public.player_profiles(user_id,display_name) values(p_user_id,p_display_name)
  on conflict(user_id) do nothing;
  if not found then return false; end if;
  insert into public.player_wallets(user_id,credits) values(p_user_id,350);
  insert into public.wallet_ledger(user_id,delta,reason,operation_key) values(p_user_id,350,'starter','initial-v1');
  insert into public.player_elites(user_id,elite_id)
    select p_user_id,elite_id from public.elite_catalog where starter;
  insert into public.player_squads(user_id,faction,slot,display_name)
    select p_user_id,faction,1,faction||' 1' from public.elite_catalog where starter group by faction;
  insert into public.squad_members(user_id,faction,slot,position,elite_id)
    select p_user_id,faction,1,row_number() over(partition by faction order by elite_id)::smallint,elite_id
    from public.elite_catalog where starter;
  return true;
end $$;
revoke all on function public.corium_initialize_player(uuid,text) from public,anon,authenticated;
grant execute on function public.corium_initialize_player(uuid,text) to service_role;
