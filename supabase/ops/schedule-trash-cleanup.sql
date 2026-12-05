-- First create Vault secrets archive_project_url and archive_trash_cleanup_secret in the Dashboard.
-- The second secret must match the Edge Function's TRASH_CLEANUP_SECRET.
create extension if not exists pg_cron;
create extension if not exists pg_net;

do $$
begin
  if not exists (select from vault.decrypted_secrets where name = 'archive_project_url'
    and decrypted_secret ~ '^https://[a-z0-9]{20}\.supabase\.co$')
    or not exists (select from vault.decrypted_secrets where name = 'archive_trash_cleanup_secret'
      and length(decrypted_secret) >= 32) then
    raise exception 'Create both required Vault secrets before scheduling cleanup';
  end if;
end;
$$;

select cron.schedule('archive-trash-cleanup', '17 * * * *', $job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'archive_project_url') || '/functions/v1/trash-cleanup',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-cleanup-secret',(select decrypted_secret from vault.decrypted_secrets where name = 'archive_trash_cleanup_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$job$);
