# Cài đặt

## Supabase

1. Tạo một dự án trong Supabase. Vào **Authentication → Sign In / Providers** và tắt **Allow new users to sign up**. Vào **Authentication → Users → Add user** để tạo tài khoản riêng.
2. Trong GitHub, mở **Settings → Secrets and variables → Actions**. Thêm ba Actions secrets `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` và `SUPABASE_DB_PASSWORD`.
3. Khi mã đã có trên `main`, chạy **Actions → Deploy Supabase migrations → Run workflow**. Migration tạo bảng nhật ký, phân quyền RLS và kho ảnh riêng tư.
4. Tạo Actions variables `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`. Có thể dùng khóa công khai anon hoặc publishable. Giữ khóa service role và mật khẩu cơ sở dữ liệu trong hệ thống secrets.
5. Để kết nối bản chạy trên máy, sao chép `.env.example` thành `.env.local`, điền hai biến `VITE_SUPABASE_*` và khởi động lại Vite.

## GitHub Pages

1. Mở **Settings → Pages**, chọn **GitHub Actions** ở mục **Source**.
2. Sau khi PR đã qua CI và được merge, workflow **Deploy GitHub Pages** chạy trên `main`. Có thể chạy lại từ **Actions** sau khi cập nhật biến.
3. Mở URL từ lần deploy thành công. Trên điện thoại, đăng nhập, thêm bài hư cấu kèm ảnh, mở lại bài, chuyển vào thùng rác và khôi phục. Sau đó đăng xuất.

Nếu chưa cấu hình hai biến Supabase, bản build cung cấp chế độ lưu trên thiết bị. Bài viết từ chế độ này chỉ có trong trình duyệt đã tạo chúng.

## Dữ liệu và thử nghiệm

- Tài khoản Supabase có thể khôi phục bài từ **Lịch → Thùng rác** trong 30 ngày. Bản nháp, ảnh đại diện và chỉ số ở trong IndexedDB. Giữ dữ liệu trình duyệt nếu còn cần chúng.
- Có thể chạy Supabase CLI và Docker với `supabase start`. Tạo tài khoản thử trong Studio. Nếu muốn chạy seed hư cấu sau đó, đặt `archive.seed_owner` thành UUID tài khoản thử trong cùng phiên SQL, rồi chạy `supabase/seed.sql`.
- Xuất/nhập bản sao lưu và đồng bộ dữ liệu trên thiết bị thuộc các giai đoạn sau.
