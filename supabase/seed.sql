-- Local development only. Set archive.seed_owner to the UUID of a test account
-- created in local Supabase Studio before running this statement.
insert into public.entries (id, user_id, day, title, body)
select '20da0be7-f6a5-4577-b281-c199b9bbb496', id, current_date,
  'Một buổi chiều yên tĩnh', 'Hôm nay tôi tưới cây và đọc vài trang sách bên cửa sổ. Đây là bài viết hư cấu.'
from auth.users
where id::text = current_setting('archive.seed_owner', true)
on conflict (id) do nothing;
