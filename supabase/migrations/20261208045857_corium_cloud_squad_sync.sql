-- Atomic, versioned cloud squad saves. No client grants for mutations.
alter table public.player_squads add column revision integer not null default 1 check(revision>=1);
create function public.corium_save_squad(p_user_id uuid,p_faction text,p_slot integer,p_expected_revision integer,p_elite_ids text[])
returns jsonb language plpgsql security invoker set search_path='' as $$
declare old_revision integer; next_revision integer; n integer;
begin
  if p_faction is null or p_faction not in ('union','black_comet','astra') or p_slot is null or p_slot not between 1 and 3
      or p_expected_revision is null or p_expected_revision<0 or p_elite_ids is null
      or coalesce(array_ndims(p_elite_ids),1)<>1 or cardinality(p_elite_ids)>5 then
    return jsonb_build_object('ok',false,'error','invalid_squad');
  end if;
  n:=cardinality(p_elite_ids);
  if (select count(distinct id) from unnest(p_elite_ids) as t(id))<>n then return jsonb_build_object('ok',false,'error','invalid_squad'); end if;
  -- Serialize all saves for the same player, including previously nonexistent slots.
  perform 1 from public.player_profiles where user_id=p_user_id for update;
  if not found then return jsonb_build_object('ok',false,'error','account_not_initialized'); end if;
  if (select count(*) from public.player_elites e join public.elite_catalog c using(elite_id) where e.user_id=p_user_id and c.faction=p_faction and e.elite_id=any(p_elite_ids))<>n then
    return jsonb_build_object('ok',false,'error','invalid_squad');
  end if;
  select revision into old_revision from public.player_squads where user_id=p_user_id and faction=p_faction and slot=p_slot;
  if coalesce(old_revision,0)<>p_expected_revision then
    return jsonb_build_object('ok',false,'error','revision_conflict','revision',coalesce(old_revision,0));
  end if;
  next_revision:=coalesce(old_revision,0)+1;
  insert into public.player_squads(user_id,faction,slot,display_name,revision)
    values(p_user_id,p_faction,p_slot,p_faction||' '||p_slot::text,next_revision)
    on conflict(user_id,faction,slot) do update set revision=excluded.revision,updated_at=now();
  delete from public.squad_members where user_id=p_user_id and faction=p_faction and slot=p_slot;
  insert into public.squad_members(user_id,faction,slot,position,elite_id)
    select p_user_id,p_faction,p_slot,ord::smallint,id from unnest(p_elite_ids) with ordinality as t(id,ord);
  return jsonb_build_object('ok',true,'revision',next_revision);
end $$;
revoke all on function public.corium_save_squad(uuid,text,integer,integer,text[]) from public,anon,authenticated;
grant execute on function public.corium_save_squad(uuid,text,integer,integer,text[]) to service_role;
-- All data is read in one SQL statement; no interleaved partial squad snapshots.
create function public.corium_account_snapshot()
returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object(
 'profile',to_jsonb(p),
 'wallet',(select to_jsonb(w) from public.player_wallets w where w.user_id=p.user_id),
 'elites',coalesce((select jsonb_agg(to_jsonb(e) order by e.elite_id) from public.player_elites e where e.user_id=p.user_id),'[]'::jsonb),
 'squads',coalesce((select jsonb_agg(to_jsonb(s) order by s.faction,s.slot) from public.player_squads s where s.user_id=p.user_id),'[]'::jsonb),
 'members',coalesce((select jsonb_agg(to_jsonb(m) order by m.faction,m.slot,m.position) from public.squad_members m where m.user_id=p.user_id),'[]'::jsonb),
 'campaign',coalesce((select jsonb_agg(to_jsonb(g) order by g.season_id,g.stage_id) from public.campaign_progress g where g.user_id=p.user_id),'[]'::jsonb),
 'archive',coalesce((select jsonb_agg(to_jsonb(a) order by a.season_id,a.record_id) from public.player_archive a where a.user_id=p.user_id),'[]'::jsonb)
) from public.player_profiles p where p.user_id=(select auth.uid())
$$;
revoke all on function public.corium_account_snapshot() from public,anon,authenticated;
grant execute on function public.corium_account_snapshot() to authenticated;

