-- INT-01 + SEC-12: vehicle locations through the public API, for a linked system (ViperLogistics).
--
-- Until now the API left locations out on purpose (docs/MCP.md): they stay in Traccar, and the
-- privacy rules (working hours, the driver's private switch, the view log) ran only in this app.
-- This opens them to a key that carries the new `locations` scope, under the same rules:
--
--   * The key decides the organization; only that organization's vehicles are asked about.
--   * The edge function hides what the app hides (supabase/functions/public-api/privacy.js, the
--     same file the app imports) and records every look in privacy_view_log, as kind 'api', with
--     the key and the name of the person who looked in the other system.
--   * The `movement` question ("did the vehicle move since …?") answers yes or no and a time,
--     never a place, so it is answered in hidden time too. It is still recorded.
--
-- Creating a key with `locations` needs privacy.manage as well as integrations.manage: whoever
-- can hand locations to another system is whoever answers for the privacy policy.
begin;

-- ===== 1. The scope =====
alter table public.api_keys drop constraint if exists api_keys_scopes_check;
alter table public.api_keys add constraint api_keys_scopes_check
  check (cardinality(scopes) > 0 and scopes <@ array['read', 'write', 'locations']::text[]);

create or replace function public.create_api_key(
  p_name text,
  p_scopes text[] default array['read'],
  p_expires_at timestamptz default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public', 'extensions'
as $$
declare
  v_org uuid := public.current_org_id();
  v_key text;
  v_expires timestamptz := coalesce(p_expires_at, now() + interval '1 year');
  v_id uuid;
begin
  if v_org is null or not public.has_permission('integrations.manage') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_name, ''))) = 0 then
    raise exception 'a name is required' using errcode = '22023';
  end if;
  if cardinality(p_scopes) = 0 or not (p_scopes <@ array['read', 'write', 'locations']::text[]) then
    raise exception 'unknown scope' using errcode = '22023';
  end if;
  if 'locations' = any (p_scopes) and not public.has_permission('privacy.manage') then
    raise exception 'locations need privacy.manage' using errcode = '42501';
  end if;
  if v_expires <= now() or v_expires > now() + interval '2 years' then
    raise exception 'the expiry must be within two years' using errcode = '22023';
  end if;
  v_key := 'vf_' || encode(gen_random_bytes(20), 'hex');
  insert into public.api_keys (org_id, name, prefix, key_hash, scopes, expires_at, created_by)
  values (v_org, btrim(p_name), left(v_key, 8), public.api_key_hash(v_key), p_scopes, v_expires,
          auth.uid())
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'key', v_key, 'expires_at', v_expires);
end;
$$;

revoke all on function public.create_api_key(text, text[], timestamptz) from public, anon;
grant execute on function public.create_api_key(text, text[], timestamptz) to authenticated;

-- ===== 2. The view log knows a look through the API =====
alter table public.privacy_view_log add column if not exists api_key_id uuid
  references public.api_keys (id) on delete set null;
-- Who looked, as the other system names them ("Dana Cohen (ViperLogistics)"). Free text: that
-- person has no profile here.
alter table public.privacy_view_log add column if not exists actor text
  check (actor is null or length(actor) <= 120);
alter table public.privacy_view_log drop constraint if exists privacy_view_log_view_check;
alter table public.privacy_view_log add constraint privacy_view_log_view_check
  check (view in ('replay', 'report', 'live', 'share', 'export', 'api'));

-- ===== 3. What the edge function needs to answer =====
-- The organization's vehicles (all, or the asked ones that are its own), its privacy policy and
-- the private periods that touch [from, to]. Service role only: the key was checked by
-- api_authorize just before.
create or replace function public.api_locations_context(
  p_org uuid, p_device_ids integer[], p_from timestamptz, p_to timestamptz)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $$
  select jsonb_build_object(
    'vehicles', coalesce((
      select jsonb_agg(jsonb_build_object(
               'vehicle_id', v.id,
               'traccar_device_id', v.traccar_device_id,
               'name', nullif(concat_ws(' ', v.make, v.model), ''),
               'plate_number', v.plate_number)
             order by v.plate_number, v.traccar_device_id)
        from public.vehicles v
       where v.org_id = p_org
         and v.traccar_device_id is not null
         and (p_device_ids is null or v.traccar_device_id = any (p_device_ids))), '[]'::jsonb),
    'policy', (select to_jsonb(p) - 'org_id' - 'updated_by' - 'updated_at'
                 from public.privacy_policies p where p.org_id = p_org),
    'periods', coalesce((
      select jsonb_agg(jsonb_build_object(
               'traccar_device_id', pp.traccar_device_id,
               'started_at', pp.started_at,
               'ended_at', pp.ended_at))
        from public.privacy_private_periods pp
       where pp.org_id = p_org
         and pp.traccar_device_id is not null
         and (p_device_ids is null or pp.traccar_device_id = any (p_device_ids))
         and pp.started_at < coalesce(p_to, now())
         and (pp.ended_at is null or pp.ended_at > coalesce(p_from, now()))), '[]'::jsonb))
$$;

revoke all on function public.api_locations_context(uuid, integer[], timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.api_locations_context(uuid, integer[], timestamptz, timestamptz)
  to service_role;

create or replace function public.api_log_location_view(
  p_org uuid, p_key uuid, p_device_ids integer[], p_from timestamptz, p_to timestamptz,
  p_actor text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if p_org is null or coalesce(cardinality(p_device_ids), 0) = 0 then
    return;
  end if;
  insert into public.privacy_view_log
    (org_id, profile_id, traccar_device_ids, view, from_time, to_time, api_key_id, actor)
  values (p_org, null, p_device_ids[1:200], 'api', p_from, p_to,
          (select k.id from public.api_keys k where k.id = p_key and k.org_id = p_org),
          nullif(left(btrim(coalesce(p_actor, '')), 120), ''));
end $$;

revoke all on function public.api_log_location_view(uuid, uuid, integer[], timestamptz, timestamptz, text)
  from public, anon, authenticated;
grant execute on function public.api_log_location_view(uuid, uuid, integer[], timestamptz, timestamptz, text)
  to service_role;

commit;
