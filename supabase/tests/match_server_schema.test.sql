-- The server's base tables (20261206110000): the audit trigger on tables without `id` or `org_id`,
-- API keys with a pepper, and no file paths in the public API.
\set ON_ERROR_STOP 1
begin;

insert into public.organizations (id, name) values ('a4000000-0000-0000-0000-000000000000', 'Server A');

do $$
declare
  r public.audit_log;
begin
  insert into public.privacy_policies (org_id) values ('a4000000-0000-0000-0000-000000000000');
  select * into r from public.audit_log where table_name = 'privacy_policies' order by id desc limit 1;
  assert r.org_id = 'a4000000-0000-0000-0000-000000000000' and r.action = 'insert' and r.old_data is null,
    'a table without id is audited';
  update public.privacy_policies set hide_outside_hours = true
   where org_id = 'a4000000-0000-0000-0000-000000000000';
  select * into r from public.audit_log where table_name = 'privacy_policies' order by id desc limit 1;
  assert r.action = 'update' and r.old_data is not null and r.new_data is not null, 'both sides of an update';

  insert into public.org_fuel_settings (org_id) values ('a4000000-0000-0000-0000-000000000000');
  insert into public.sim_cards (iccid) values ('8997200000000000001');
  delete from public.sim_cards where iccid = '8997200000000000001';
  select * into r from public.audit_log where table_name = 'sim_cards' order by id desc limit 1;
  assert r.action = 'delete' and r.org_id is null and r.new_data is null, 'a table without org_id is audited';

  perform public.api_key_set_pepper(repeat('p', 40));
  assert public.api_key_hash('vf_x') like 'h1:%', 'the pepper is used';
  assert (select 'file_path' = any (hidden) from public.api_v1_resource('documents')), 'no file paths';
end $$;

rollback;
