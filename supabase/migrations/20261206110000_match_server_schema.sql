-- The base tables on the server (0001_viper_fleet_init.sql) differ from what the test stand-in had,
-- so some functions passed the tests and would fail in production. The stand-in now matches; these
-- are the functions, unchanged except for what is named in each title.
begin;

-- ===== 1. The audit trigger also serves tables without an `id` or `org_id` column =====
-- (privacy_policies, org_fuel_settings, api_limits, sim_cards): the row was refused before.
create or replace function public.audit_row()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
begin
  insert into public.audit_log (org_id, user_id, action, table_name, row_id, old_data, new_data)
  values ((v_row->>'org_id')::uuid, auth.uid(), lower(tg_op), tg_table_name, v_row->>'id', v_old, v_new);
  return null;
end;
$$;

-- ===== 2. pgcrypto is in the schema `extensions` =====
create or replace function public.api_key_hash(p_key text)
returns text
language plpgsql
stable
security definer
set search_path to 'public', 'extensions'
as $$
declare
  pepper text;
begin
  if to_regclass('vault.decrypted_secrets') is not null then
    execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1'
      into pepper using 'api_key_pepper';
  end if;
  if pepper is null or pepper = '' then
    return encode(sha256(convert_to(p_key, 'UTF8')), 'hex');
  end if;
  return 'h1:' || encode(hmac(convert_to(p_key, 'UTF8'), convert_to(pepper, 'UTF8'), 'sha256'), 'hex');
end;
$$;

-- ===== 3. documents.file_path (not storage_path), and the required documents.entity =====
create or replace function public.gov_registry_apply()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  answer record;
  expiry date;
  latest record;
  changed integer := 0;
  has_type boolean := exists (select 1 from public.document_types where key = 'vehicle_test');
begin
  for answer in
    select q.request_id, q.vehicle_id, q.org_id, r.status_code, r.content
      from public.gov_registry_requests q
      join net._http_response r on r.id = q.request_id
     where q.processed_at is null
     order by q.requested_at
  loop
    expiry := null;
    begin
      if answer.status_code = 200 then
        expiry := nullif(answer.content::jsonb #>> '{result,records,0,tokef_dt}', '')::date;
      end if;
    exception when others then
      expiry := null;
    end;

    if expiry is null then
      update public.gov_registry_requests
         set processed_at = now(),
             outcome = case when answer.status_code = 200 then 'not_found' else 'error' end
       where request_id = answer.request_id;
      continue;
    end if;

    select d.id, d.expires_at, d.file_path
      into latest
      from public.documents d
     where d.vehicle_id = answer.vehicle_id and d.document_type = 'vehicle_test'
     order by d.expires_at desc nulls last, d.created_at desc
     limit 1;

    if found and latest.expires_at is not distinct from expiry then
      update public.gov_registry_requests set processed_at = now(), outcome = 'unchanged'
       where request_id = answer.request_id;
    elsif found and latest.file_path is null then
      update public.documents set expires_at = expiry where id = latest.id;
      update public.gov_registry_requests set processed_at = now(), outcome = 'updated'
       where request_id = answer.request_id;
      changed := changed + 1;
    elsif has_type then
      insert into public.documents (org_id, entity, vehicle_id, document_type, expires_at, notes)
      values (answer.org_id, 'vehicle', answer.vehicle_id, 'vehicle_test', expiry, 'data.gov.il');
      update public.gov_registry_requests set processed_at = now(), outcome = 'updated'
       where request_id = answer.request_id;
      changed := changed + 1;
    else
      update public.gov_registry_requests set processed_at = now(), outcome = 'error'
       where request_id = answer.request_id;
    end if;
  end loop;

  -- pg_net keeps answers for a few hours: what never came back is closed as an error, and old
  -- rows are removed.
  update public.gov_registry_requests set processed_at = now(), outcome = 'error'
   where processed_at is null and requested_at < now() - interval '1 day';
  delete from public.gov_registry_requests where requested_at < now() - interval '14 days';

  return changed;
end;
$$;

create or replace function public.privacy_erase_driver(p_driver uuid)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_driver public.drivers := public.privacy_driver_of_org(p_driver);
  v_files jsonb := '[]';
  v_paths jsonb;
  v_table text;
  v_column text;
  v_count integer;
  v_counts jsonb := '{}';
begin
  -- Files of the driver's own documents (bucket "documents") and of other driver records
  -- (bucket "fleet-files"), for the app to delete from storage.
  select coalesce(jsonb_agg(jsonb_build_object('bucket', 'documents', 'path', file_path)), '[]')
    into v_files from public.documents where driver_id = p_driver and file_path is not null;
  for v_table, v_column in
    select c.table_name, c.column_name from information_schema.columns c
     where c.table_schema = 'public' and c.column_name like '%path'
       and c.table_name in (select public.privacy_driver_tables()) and c.table_name <> 'documents'
  loop
    execute format('select coalesce(jsonb_agg(jsonb_build_object(''bucket'', ''fleet-files'', ''path'', t.%I)), ''[]'')
                      from public.%I t where t.driver_id = $1 and t.%I is not null', v_column, v_table, v_column)
      into v_paths using p_driver;
    v_files := v_files || v_paths;
  end loop;

  delete from public.documents where driver_id = p_driver;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('documents', v_count);

  update public.drivers
     set full_name = 'נהג שנמחק', national_id = null, phone = null, email = null,
         license_number = null, notes = null, traccar_driver_id = null, erased_at = now()
   where id = p_driver;

  -- The audit log kept full copies of the row; keep that something changed, not what.
  update public.audit_log
     set old_data = case when old_data is null then null else '{"erased": true}'::jsonb end,
         new_data = case when new_data is null then null else '{"erased": true}'::jsonb end
   where (table_name = 'drivers' and row_id = p_driver::text)
      or old_data->>'driver_id' = p_driver::text
      or new_data->>'driver_id' = p_driver::text;
  get diagnostics v_count = row_count;
  v_counts := v_counts || jsonb_build_object('audit_log', v_count);

  if v_driver.profile_id is not null then
    -- The name only: switching the user off stays a user-management action (SEC-08).
    update public.profiles set full_name = null, erased_at = now() where id = v_driver.profile_id;
  end if;

  insert into public.audit_log (org_id, user_id, action, table_name, row_id, new_data)
  values (v_driver.org_id, auth.uid(), 'update', 'drivers', p_driver::text,
          jsonb_build_object('erased', true, 'files', jsonb_array_length(v_files)));
  return jsonb_build_object('files', v_files, 'tables', v_counts);
end;
$$;

-- The path of a document's file stays out of the public API.
create or replace function public.api_v1_resource(p_name text)
returns table (relation text, hidden text[], changed text, ordering text)
language sql
immutable
as $$
  select r.relation, r.hidden, r.changed, r.ordering
    from (values
      ('vehicles', 'vehicles', array['org_id'], null, null),
      ('drivers', 'drivers', array['org_id', 'national_id'], null, null),
      ('assignments', 'vehicle_driver_assignments', array['org_id'], 'starts_at', null),
      ('documents', 'documents', array['org_id', 'file_path'], null, null),
      ('work_orders', 'work_orders', array['org_id', 'invoice_path'], null, null),
      ('issues', 'issues', array['org_id', 'photos'], null, null),
      ('inspections', 'inspections', array['org_id', 'signature_path'], null, null),
      ('incidents', 'incidents', array['org_id'], null, null),
      ('fuel', 'fuel_transactions', array['org_id'], null, null),
      ('expenses', 'vehicle_expenses', array['org_id', 'receipt_path'], null, null),
      ('monthly_costs', 'vehicle_monthly_costs', array['org_id'], 'month',
        'month, vehicle_id, category'),
      ('violations', 'driver_violations', array['org_id', 'document_path'], null, null),
      ('dispatch_jobs', 'dispatch_jobs',
        array['org_id', 'proof_signature_path', 'proof_photo_path', 'tracking_link'], null, null)
    ) as r (name, relation, hidden, changed, ordering)
   where r.name = p_name;
$$;

commit;
