-- Locations through the public API (20261206100000): the `locations` scope, who may create such a
-- key, the context the edge function reads (only the key's organization), and the view log.
\set ON_ERROR_STOP 1
begin;

create or replace function pg_temp.as_user(p_id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_id, true);
  execute 'set local role authenticated';
end $$;

create or replace function pg_temp.as_admin() returns void language plpgsql as $$
begin
  execute 'reset role';
  perform set_config('request.jwt.claim.sub', '', true);
end $$;

insert into public.organizations (id, name) values
  ('a3000000-0000-0000-0000-000000000000', 'Loc A'),
  ('b3000000-0000-0000-0000-000000000000', 'Loc B');
insert into public.profiles (id, org_id, role) values
  ('00000000-0000-0000-0000-0000000003a1', 'a3000000-0000-0000-0000-000000000000', 'owner'),
  ('00000000-0000-0000-0000-0000000003a2', 'a3000000-0000-0000-0000-000000000000', 'admin');
-- The admin manages integrations but not privacy.
insert into public.user_permissions (user_id, permission, granted) values
  ('00000000-0000-0000-0000-0000000003a2', 'privacy.manage', false);

insert into public.vehicles (id, org_id, traccar_device_id, plate_number, make, model) values
  ('e3000000-0000-0000-0000-000000000001', 'a3000000-0000-0000-0000-000000000000', 701, '70-100-01', 'וולוו', 'FH'),
  ('e3000000-0000-0000-0000-000000000002', 'a3000000-0000-0000-0000-000000000000', 702, '70-200-02', null, null),
  ('e3000000-0000-0000-0000-000000000003', 'a3000000-0000-0000-0000-000000000000', null, '70-300-03', null, null),
  ('e3000000-0000-0000-0000-000000000004', 'b3000000-0000-0000-0000-000000000000', 703, '70-400-04', null, null);

insert into public.privacy_policies (org_id, hide_outside_hours, work_start, work_end)
values ('a3000000-0000-0000-0000-000000000000', true, '06:00', '18:00');
insert into public.privacy_private_periods (org_id, traccar_device_id, started_at, ended_at) values
  ('a3000000-0000-0000-0000-000000000000', 701, now() - interval '3 hours', now() - interval '2 hours'),
  ('a3000000-0000-0000-0000-000000000000', 701, now() - interval '3 days', now() - interval '2 days'),
  ('b3000000-0000-0000-0000-000000000000', 703, now() - interval '1 hour', null);

-- ===== who may create a key with locations =====
select pg_temp.as_user('00000000-0000-0000-0000-0000000003a2');
do $$
declare
  v jsonb;
begin
  v := public.create_api_key('BI', array['read']);
  assert v->>'key' like 'vf_%', 'integrations.manage alone makes a read key';
  begin
    perform public.create_api_key('Logistics', array['locations']);
    assert false, 'locations need privacy.manage';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.create_api_key('Bad', array['everything']);
    assert false, 'unknown scope';
  exception when invalid_parameter_value then null;
  end;
end $$;

select pg_temp.as_user('00000000-0000-0000-0000-0000000003a1');
do $$
declare
  v jsonb;
begin
  v := public.create_api_key('Logistics', array['locations']);
  perform set_config('test.loc_key', v->>'key', true);
  perform set_config('test.loc_key_id', v->>'id', true);
end $$;

-- ===== the gateway functions are the service role's only =====
do $$ begin
  begin
    perform public.api_locations_context('a3000000-0000-0000-0000-000000000000', null, now(), now());
    assert false, 'a signed-in user cannot read locations context';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.api_log_location_view('a3000000-0000-0000-0000-000000000000', null, array[701], now(), now(), 'x');
    assert false, 'a signed-in user cannot write the view log for an organization';
  exception when insufficient_privilege then null;
  end;
end $$;
select pg_temp.as_admin();

-- ===== the scope =====
do $$
declare
  k text := current_setting('test.loc_key');
begin
  assert (public.api_authorize(k, 'locations')->>'status') = '200', 'the locations key asks for locations';
  assert (public.api_authorize(k, 'read')->>'status') = '403', 'a locations key does not read lists';
  assert (public.api_authorize((select 'vf_' || repeat('0', 40)), 'locations')->>'status') = '401', 'unknown key';
end $$;

-- ===== the context stays in the organization =====
do $$
declare
  v jsonb;
begin
  v := public.api_locations_context('a3000000-0000-0000-0000-000000000000', null,
         now() - interval '4 hours', now());
  assert jsonb_array_length(v->'vehicles') = 2, 'all of A''s vehicles with a device, not B''s';
  assert v->'vehicles'->0->>'name' = 'וולוו FH', 'named by make and model';
  assert v->'vehicles'->1->'name' = 'null'::jsonb, 'no make or model, no name';
  assert v->'policy'->>'hide_outside_hours' = 'true', 'the policy';
  assert not (v->'policy' ? 'org_id'), 'no org id in the policy';
  assert jsonb_array_length(v->'periods') = 1, 'only the private period that touches the range';

  v := public.api_locations_context('a3000000-0000-0000-0000-000000000000', array[701, 703],
         now() - interval '1 hour', now());
  assert jsonb_array_length(v->'vehicles') = 1 and (v->'vehicles'->0->>'traccar_device_id')::int = 701,
    'B''s device is not answered for A''s key';
  assert jsonb_array_length(v->'periods') = 0, 'B''s private period is not A''s';

  v := public.api_locations_context('b3000000-0000-0000-0000-000000000000', null, now(), now());
  assert v->'policy' = 'null'::jsonb or v->'policy' is null, 'no policy row means the defaults';
  assert jsonb_array_length(v->'periods') = 1, 'an open period is still on';
end $$;

-- ===== the view log =====
do $$
declare
  r public.privacy_view_log;
begin
  perform public.api_log_location_view('a3000000-0000-0000-0000-000000000000',
    current_setting('test.loc_key_id')::uuid, array[701, 702], now() - interval '1 hour', now(),
    '  דנה כהן (ViperLogistics)  ');
  select * into r from public.privacy_view_log
   where org_id = 'a3000000-0000-0000-0000-000000000000' order by id desc limit 1;
  assert r.view = 'api' and r.profile_id is null, 'recorded as a look through the API';
  assert r.actor = 'דנה כהן (ViperLogistics)', 'the person who looked, trimmed';
  assert r.api_key_id = current_setting('test.loc_key_id')::uuid, 'the key';
  assert r.traccar_device_ids = array[701, 702], 'the vehicles';

  -- Another organization's key id is not kept.
  perform public.api_log_location_view('b3000000-0000-0000-0000-000000000000',
    current_setting('test.loc_key_id')::uuid, array[703], now(), now(), null);
  select * into r from public.privacy_view_log
   where org_id = 'b3000000-0000-0000-0000-000000000000' order by id desc limit 1;
  assert r.api_key_id is null and r.actor is null, 'no foreign key id, no empty actor';
end $$;

rollback;
