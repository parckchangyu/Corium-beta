-- Trusted battle archive and source-separated research reporting.
alter table public.matches add column data_source text not null default 'legacy' check(data_source in ('legacy','live','simulation','qa'));
alter table public.matches add column archive_hash text check(archive_hash ~ '^[0-9a-f]{64}$');
alter table public.matches add constraint match_archive_source_integrity check(
 data_source='legacy' or
 (archive_hash is not null and status='completed' and
  ((data_source='live' and mode<>'simulation' and verification='server_verified') or
   (data_source='simulation' and mode='simulation' and verification='simulation') or
   (data_source='qa' and verification='unverified'))));
create index matches_research_idx on public.matches(data_source,finished_at desc,mode,engine_version,balance_version) where status='completed';

create function public.corium_archive_match(p_match_id uuid,p_record jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 src text:=p_record->>'source'; sc jsonb:=p_record->'scenario'; outcome jsonb:=p_record->'outcome';
 players jsonb:=p_record->'participants'; ev jsonb:=p_record->'events'; cp jsonb:=p_record->'checkpoint';
 mode_name text:=sc->>'mode'; v_hash text; old_hash text; final_tick bigint; win smallint; p jsonb; e jsonb;
 s integer; seat_humans integer:=0; event_no bigint:=0; prev_tick bigint:=-1; event_tick bigint; event_seat smallint;
begin
 if p_match_id is null or jsonb_typeof(p_record) is distinct from 'object' or octet_length(p_record::text)>4000000 then raise exception 'invalid_archive'; end if;
 if src is null or src not in ('live','simulation','qa') or mode_name is null or mode_name not in ('campaign','ai_battle','friend_match','simulation') or
   (src='live' and mode_name='simulation') or (src='simulation' and mode_name<>'simulation') then raise exception 'invalid_source'; end if;
 if coalesce(outcome->>'complete','false')<>'true' or coalesce(outcome->>'reason','') not in ('ore-goal','simultaneous-equal-goal','round-score','round-score-tie','carrier-destroyed','both-carriers-lost') then raise exception 'incomplete_match'; end if;
 if coalesce(p_record->>'engineVersion','') !~ '^[0-9a-f]{64}$' or coalesce(p_record->>'balanceVersion','') !~ '^[0-9a-f]{64}$' or coalesce(cp->>'hash','') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_version'; end if;
 final_tick:=(outcome->>'tick')::bigint; win:=(outcome->>'winner')::smallint;
 if final_tick is null or final_tick not between 1 and 100000 or (win is not null and win not in (0,1)) or
   (outcome->>'round')::integer not between 1 and 50 or outcome->>'round' is null or
   ((outcome->>'reason' in ('simultaneous-equal-goal','round-score-tie','both-carriers-lost')) is distinct from (win is null)) or
   (cp->'data'->>'tick')::bigint is distinct from final_tick or jsonb_typeof(cp->'data') is distinct from 'object' then raise exception 'invalid_outcome'; end if;
 if jsonb_typeof(players) is distinct from 'array' or jsonb_array_length(players)<>2 or jsonb_typeof(ev) is distinct from 'array' or jsonb_array_length(ev)>20000 then raise exception 'invalid_archive_shape'; end if;
 if jsonb_typeof(sc->'teams') is distinct from 'array' or jsonb_array_length(sc->'teams')<>2 or jsonb_typeof(sc->'growth') is distinct from 'array' or jsonb_array_length(sc->'growth')<>2 then raise exception 'invalid_scenario'; end if;
 for s in 0..1 loop
  p:=players->s;
  if (p->>'seat')::integer is distinct from s or p->>'actorType' is distinct from (case when mode_name='simulation' or (mode_name in ('campaign','ai_battle') and s=1) then 'ai' else 'human' end) then raise exception 'invalid_participant'; end if;
  if p->>'actorType'='human' then seat_humans:=seat_humans+1; end if;
  if (src='live' and p->>'actorType'='human' and p->>'userId' is null) or ((src<>'live' or p->>'actorType'='ai') and p->>'userId' is not null) then raise exception 'invalid_participant_identity'; end if;
  if jsonb_typeof(sc->'growth'->s) is distinct from 'array' or jsonb_array_length(sc->'growth'->s)<>5 then raise exception 'invalid_lineup'; end if;
  if jsonb_typeof(p->'metrics') is distinct from 'object' then raise exception 'invalid_metrics'; end if;
 end loop;
 if src='live' and seat_humans<1 then raise exception 'no_human_participant'; end if;
 v_hash:=encode(sha256(convert_to(p_record::text,'UTF8')),'hex');
 -- Idempotent retry and same-ID concurrent serialization. The full write is one transaction.
 perform pg_advisory_xact_lock(hashtextextended(p_match_id::text,0));
 select archive_hash into old_hash from public.matches where match_id=p_match_id;
 if found then
  if old_hash is distinct from v_hash then raise exception 'archive_conflict'; end if;
  return jsonb_build_object('ok',true,'duplicate',true,'match_id',p_match_id);
 end if;
 insert into public.matches(match_id,mode,status,engine_version,balance_version,season_id,stage_id,seed,initial_state,verification,winner_seat,end_reason,rounds,duration_ms,started_at,finished_at,data_source,archive_hash)
 values(p_match_id,mode_name,'completed',p_record->>'engineVersion',p_record->>'balanceVersion','s1',(sc->>'stage')::integer,(sc->>'seed')::bigint,sc,
  case src when 'live' then 'server_verified' when 'simulation' then 'simulation' else 'unverified' end,win,outcome->>'reason',(outcome->>'round')::integer,final_tick*50,
  now()-make_interval(secs=>(final_tick*0.05)::double precision),now(),src,v_hash);
 for s in 0..1 loop
  p:=players->s;
  insert into public.match_players(match_id,seat,user_id,actor_type,faction,lineup_snapshot,ai_difficulty,result,metrics)
  values(p_match_id,s,(p->>'userId')::uuid,p->>'actorType',sc->'teams'->>s,sc->'growth'->s,p->>'aiDifficulty',
   case when win is null then 'draw' when win=s then 'win' else 'loss' end,p->'metrics');
 end loop;
 for e in select value from jsonb_array_elements(ev) loop
  event_tick:=(e->>'tick')::bigint; event_seat:=(e->>'seat')::smallint;
  if event_tick is null or event_tick<prev_tick or event_tick>final_tick or event_seat is null or event_seat not in (0,1) or
     (players->event_seat->>'actorType')<>'human' or coalesce(e->>'phase','') not in ('command','action') or
     e->>'round' is null or (e->>'round')::integer not between 1 and (outcome->>'round')::integer or
     jsonb_typeof(e->'command') is distinct from 'object' or coalesce(e->'command'->>'type','') not in ('ready','deploy','produce','upgrade','mine','move','attack','attack-carrier','guard','withdraw','cancel','skill') then raise exception 'invalid_event'; end if;
  insert into public.match_events(match_id,seq,tick,round_no,phase,actor_seat,event_type,payload)
   values(p_match_id,event_no,event_tick,(e->>'round')::integer,e->>'phase',event_seat,e->'command'->>'type',jsonb_build_object('seq',(e->>'seq')::bigint,'command',e->'command'));
  prev_tick:=event_tick;event_no:=event_no+1;
 end loop;
 insert into public.match_checkpoints(match_id,tick,last_event_seq,state,state_hash) values(p_match_id,final_tick,event_no-1,cp->'data',cp->>'hash');
 return jsonb_build_object('ok',true,'duplicate',false,'match_id',p_match_id,'events',event_no);
end $$;
revoke all on function public.corium_archive_match(uuid,jsonb) from public,anon,authenticated;
grant execute on function public.corium_archive_match(uuid,jsonb) to service_role;

-- Every result is grouped by exact mode, engine and balance version; no player identifiers returned.
create function public.corium_lab_summary(p_source text default 'live',p_mode text default null,p_balance text default null,p_since timestamptz default (now()-interval '30 days'))
returns jsonb language sql stable security invoker set search_path='' as $$
with selected as materialized (
 select * from public.matches m where m.status='completed' and m.data_source=p_source and p_source in ('live','simulation','qa') and
 (p_source<>'live' or m.verification='server_verified') and (p_mode is null or m.mode=p_mode) and (p_balance is null or m.balance_version=p_balance) and m.finished_at>=coalesce(p_since,now()-interval '30 days')
), seats as materialized (
 select m.mode,m.engine_version,m.balance_version,p.* from selected m join public.match_players p using(match_id)
), groups as (
 select mode,engine_version,balance_version,count(*) as matches,round(avg(duration_ms)) as avg_duration_ms,round(avg(rounds),2) as avg_rounds,
 count(*) filter(where end_reason in ('ore-goal','simultaneous-equal-goal')) as economic_wins,
 count(*) filter(where end_reason in ('carrier-destroyed','both-carriers-lost')) as carrier_ends,
 count(*) filter(where winner_seat is null) as draws from selected group by 1,2,3
), factions as (
 select mode,engine_version,balance_version,actor_type,faction,count(*) as appearances,count(*) filter(where result='win') as wins,count(*) filter(where result='loss') as losses,count(*) filter(where result='draw') as draws from seats group by 1,2,3,4,5
), units as (
 select s.mode,s.engine_version,s.balance_version,s.actor_type,unit->>'id' as elite_id,(unit->>'level')::integer as level,(unit->>'tier')::integer as tier,count(*) as picks,count(*) filter(where s.result='win') as wins,
 count(*) filter(where coalesce(s.metrics->'deployed','[]'::jsonb) ? (unit->>'id')) as deployed_matches
 from seats s cross join lateral jsonb_array_elements(s.lineup_snapshot) unit group by 1,2,3,4,5,6,7
), maps as (
 select mode,engine_version,balance_version,stage_id,count(*) as matches,round(avg(duration_ms)) as avg_duration_ms from selected group by 1,2,3,4
), commands as (
 select m.mode,m.engine_version,m.balance_version,e.event_type,count(*) as uses,count(distinct m.match_id) as matches from selected m join public.match_events e using(match_id) group by 1,2,3,4
)
select jsonb_build_object('source',p_source,'matches',(select count(*) from selected),'distinct_players',(select count(distinct user_id) from seats where actor_type='human'),
 'groups',coalesce((select jsonb_agg(to_jsonb(g) order by g.mode,g.balance_version,g.engine_version) from groups g),'[]'::jsonb),
 'factions',coalesce((select jsonb_agg(to_jsonb(f) order by f.mode,f.balance_version,f.engine_version,f.actor_type,f.faction) from factions f),'[]'::jsonb),
 'units',coalesce((select jsonb_agg(to_jsonb(u) order by u.mode,u.balance_version,u.engine_version,u.actor_type,u.elite_id,u.level,u.tier) from units u),'[]'::jsonb),
 'maps',coalesce((select jsonb_agg(to_jsonb(m) order by m.mode,m.balance_version,m.engine_version,m.stage_id) from maps m),'[]'::jsonb),
 'commands',coalesce((select jsonb_agg(to_jsonb(c) order by c.mode,c.balance_version,c.engine_version,c.event_type) from commands c),'[]'::jsonb))
$$;
revoke all on function public.corium_lab_summary(text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.corium_lab_summary(text,text,text,timestamptz) to service_role;
