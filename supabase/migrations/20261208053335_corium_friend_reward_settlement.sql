-- Private BETA friend reward policy. Disabled until balance amounts are approved.
create table public.friend_reward_policy (
 id boolean primary key default true check(id),
 enabled boolean not null default false,
 win_credits integer not null check(win_credits between 1 and 1000),
 loss_credits integer not null check(loss_credits between 1 and 1000),
 draw_credits integer not null check(draw_credits between 1 and 1000),
 min_duration_ms integer not null check(min_duration_ms>=60000),
 min_combat_commands integer not null check(min_combat_commands>=1),
 max_pair_per_day integer not null check(max_pair_per_day between 1 and 20),
 max_user_per_day integer not null check(max_user_per_day between 1 and 100)
);
insert into public.friend_reward_policy(id,enabled,win_credits,loss_credits,draw_credits,min_duration_ms,min_combat_commands,max_pair_per_day,max_user_per_day)
values(true,false,150,50,75,120000,3,3,10);
alter table public.friend_reward_policy enable row level security;
revoke all on public.friend_reward_policy from public,anon,authenticated;
grant select,insert,update,delete on public.friend_reward_policy to service_role;
create table public.friend_reward_receipts (
 match_id uuid primary key references public.matches(match_id) on delete cascade,
 outcome text not null check(outcome in ('paid','ineligible')),
 reason text not null,
 seat0_credits integer not null default 0 check(seat0_credits>=0),
 seat1_credits integer not null default 0 check(seat1_credits>=0),
 created_at timestamptz not null default now()
);
alter table public.friend_reward_receipts enable row level security;
revoke all on public.friend_reward_receipts from public,anon,authenticated;
grant select,insert,update,delete on public.friend_reward_receipts to service_role;
create index friend_rewards_paid_at on public.friend_reward_receipts(created_at) where outcome='paid';
create function public.corium_settle_friend_rewards(p_match_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare m public.matches%rowtype; policy public.friend_reward_policy%rowtype;
 a uuid; b uuid; w0 integer:=0; w1 integer:=0; reason_name text; receipt public.friend_reward_receipts%rowtype;
 day_start timestamptz:=date_trunc('day',now() at time zone 'UTC') at time zone 'UTC';
begin
 select * into strict m from public.matches where match_id=p_match_id for update;
 if m.mode<>'friend_match' or m.status<>'completed' or m.data_source<>'live' or m.verification<>'server_verified' then raise exception 'friend_reward_not_verified';end if;
 select * into receipt from public.friend_reward_receipts where match_id=p_match_id;
 if found then return jsonb_build_object('status',receipt.outcome,'reason',receipt.reason,'credits',jsonb_build_array(receipt.seat0_credits,receipt.seat1_credits),'duplicate',true);end if;
 select * into strict policy from public.friend_reward_policy where id=true;
 if not policy.enabled then return jsonb_build_object('status','policy_pending','credits',jsonb_build_array(0,0));end if;
 select user_id into strict a from public.match_players where match_id=p_match_id and seat=0 and actor_type='human';
 select user_id into strict b from public.match_players where match_id=p_match_id and seat=1 and actor_type='human';
 if a is null or b is null or a=b then raise exception 'friend_reward_invalid_players';end if;
 -- Stable lock order prevents concurrent matches from bypassing daily player/pair limits.
 perform 1 from public.player_wallets where user_id in (a,b) order by user_id for update;
 if (select count(*) from public.player_wallets where user_id in (a,b))<>2 then raise exception 'friend_reward_wallet_missing';end if;
 if m.duration_ms is null or m.duration_ms<policy.min_duration_ms then reason_name:='match_too_short';
 elsif exists(select 1 from generate_series(0,1) s where
   (select count(*) from public.match_events e where e.match_id=p_match_id and e.actor_seat=s and e.event_type in ('deploy','move','attack','attack-carrier','guard','skill','withdraw'))<policy.min_combat_commands)
   then reason_name:='insufficient_participation';
 elsif (select count(*) from public.friend_reward_receipts r where r.outcome='paid' and r.created_at>=day_start and
   exists(select 1 from public.match_players p where p.match_id=r.match_id and p.user_id=a) and
   exists(select 1 from public.match_players p where p.match_id=r.match_id and p.user_id=b))>=policy.max_pair_per_day then reason_name:='pair_daily_limit';
 elsif exists(select 1 from unnest(array[a,b]) u where
   (select count(*) from public.friend_reward_receipts r join public.match_players p on p.match_id=r.match_id where r.outcome='paid' and r.created_at>=day_start and p.user_id=u)>=policy.max_user_per_day)
   then reason_name:='player_daily_limit';
 end if;
 if reason_name is not null then
  insert into public.friend_reward_receipts(match_id,outcome,reason) values(p_match_id,'ineligible',reason_name);
  return jsonb_build_object('status','ineligible','reason',reason_name,'credits',jsonb_build_array(0,0));
 end if;
 if exists(select 1 from public.wallet_ledger where match_id=p_match_id and reason='match_reward') then raise exception 'prior_reward_requires_review';end if;
 w0:=case when m.winner_seat is null then policy.draw_credits when m.winner_seat=0 then policy.win_credits else policy.loss_credits end;
 w1:=case when m.winner_seat is null then policy.draw_credits when m.winner_seat=1 then policy.win_credits else policy.loss_credits end;
 if not public.corium_credit_match_reward(p_match_id,a,w0) or not public.corium_credit_match_reward(p_match_id,b,w1) then raise exception 'friend_reward_conflict';end if;
 insert into public.friend_reward_receipts(match_id,outcome,reason,seat0_credits,seat1_credits) values(p_match_id,'paid','verified_match',w0,w1);
 return jsonb_build_object('status','paid','reason','verified_match','credits',jsonb_build_array(w0,w1),'duplicate',false);
end $$;
revoke all on function public.corium_settle_friend_rewards(uuid) from public,anon,authenticated;
grant execute on function public.corium_settle_friend_rewards(uuid) to service_role;
