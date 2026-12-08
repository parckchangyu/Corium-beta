-- Prevent cross-faction squads and incomplete campaign receipts.
alter table public.elite_catalog add constraint elite_catalog_faction_key unique(elite_id,faction);
alter table public.squad_members add constraint squad_members_elite_faction_fk foreign key(elite_id,faction) references public.elite_catalog(elite_id,faction);
create index squad_members_elite_faction_idx on public.squad_members(elite_id,faction);
alter table public.campaign_progress add constraint cleared_has_both_timestamps check (clears=0 or (first_clear_at is not null and last_clear_at is not null and last_clear_at>=first_clear_at));
-- Reward amount is calculated by a trusted game server, not the client.
-- This function is restricted to service_role and requires a completed verified match.
create function public.corium_credit_match_reward(p_match_id uuid,p_user_id uuid,p_credits bigint)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
  m public.matches%rowtype;
  p public.match_players%rowtype;
  humans integer;
  players integer;
begin
  if p_credits is null or p_credits<=0 then raise exception 'reward must be positive'; end if;
  select * into strict m from public.matches where match_id=p_match_id for share;
  if m.status<>'completed' or m.verification<>'server_verified' or m.mode='simulation' then raise exception 'match not reward eligible'; end if;
  select * into strict p from public.match_players where match_id=p_match_id and user_id=p_user_id for share;
  if p.actor_type<>'human' or p.result is null or p.result not in ('win','loss','draw') then raise exception 'player not reward eligible'; end if;
  if (m.winner_seat is null and p.result<>'draw') or
     (m.winner_seat=p.seat and p.result<>'win') or
     (m.winner_seat is not null and m.winner_seat<>p.seat and p.result<>'loss') then raise exception 'result mismatch'; end if;
  select count(*),count(*) filter (where actor_type='human' and user_id is not null) into players,humans from public.match_players where match_id=p_match_id;
  if players<>2 or (m.mode='friend_match' and humans<>2) or (m.mode in ('campaign','ai_battle') and humans<>1) then raise exception 'match participants invalid'; end if;
  perform 1 from public.player_wallets where user_id=p_user_id for update;
  if not found then raise exception 'wallet missing'; end if;
  insert into public.wallet_ledger(user_id,delta,reason,match_id,operation_key) values(p_user_id,p_credits,'match_reward',p_match_id,'match:'||p_match_id::text)
    on conflict do nothing;
  if not found then return false; end if;
  update public.player_wallets set credits=credits+p_credits,updated_at=now() where user_id=p_user_id;
  return true;
end $$;
revoke all on function public.corium_credit_match_reward(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.corium_credit_match_reward(uuid,uuid,bigint) to service_role;
