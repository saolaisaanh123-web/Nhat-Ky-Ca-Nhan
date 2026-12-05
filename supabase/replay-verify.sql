do $$
begin
  if not exists (select from public.entries where id = 'b0000000-0000-4000-8000-000000000002' and body = 'Keep this') or
     not exists (select from public.account_records where user_id = 'b0000000-0000-4000-8000-000000000001' and payload = '{"steps":900}') then
    raise exception 'Migration replay changed existing data';
  end if;
end;
$$;
rollback;
