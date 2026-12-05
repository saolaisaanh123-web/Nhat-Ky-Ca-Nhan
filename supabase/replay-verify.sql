do $$
begin
  if not exists (select from public.entries where id = 'b0000000-0000-4000-8000-000000000002' and body = 'Keep this') or
     not exists (select from public.account_records where user_id = 'b0000000-0000-4000-8000-000000000001' and payload = '{"steps":900,"done":["read"]}') then
    raise exception 'Migration replay changed existing data';
  end if;
  if not exists (select from public.legacy_activity where user_id = 'b0000000-0000-4000-8000-000000000001' and steps = '900') or
     not exists (select from public.habit_logs where user_id = 'b0000000-0000-4000-8000-000000000001' and habit_id = 'read' and done) then
    raise exception 'Migration did not project existing activity';
  end if;
end;
$$;
rollback;
