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
- Trong **Cá nhân → Sao lưu bài nhật ký**, có thể xuất JSON kèm ảnh, nhập bản sao, xuất Markdown hoặc in và lưu PDF. Bản sao JSON chứa các bài đang lưu. Dữ liệu theo dõi và ghi nhanh nằm ngoài bản sao này.
- Mở web khi có mạng ít nhất một lần để PWA tải các tệp cần thiết. Khi mất mạng, tài khoản đã đăng nhập có thể sửa các bài có trong bộ nhớ thiết bị. Các thay đổi chờ đồng bộ. Nếu máy chủ có bản mới hơn, bản sửa ngoại tuyến được lưu thành bài riêng để đối chiếu.
- **Lịch sử chỉnh sửa** lưu tối đa 20 phiên bản phần chữ trên trình duyệt đã sửa bài. Mở phiên bản cũ và đưa nội dung vào bản nháp trước khi bấm **Lưu bài**.

## Công cụ AI tùy chọn

Nhật ký tiếng Anh có thể dùng thủ công ngay. Để dùng dịch, góp ý, ngữ pháp và gợi ý từ vựng bằng AI:

1. Áp dụng migration `20261204010000_ai_quota.sql` cho dự án Supabase. Hàm giới hạn mỗi tài khoản 20 yêu cầu AI/ngày UTC.
2. Đặt `OPENAI_API_KEY` trong **Edge Functions → Secrets** của Supabase. Không đặt khóa này trong GitHub Pages Variables.
3. Từ bản checkout đã link dự án, chạy `supabase functions deploy archive-ai --no-verify-jwt`. Hàm tự kiểm tra access token với Supabase Auth trước khi gọi AI.
4. Tạo GitHub Actions variable `VITE_ARCHIVE_AI_ENABLED` với giá trị `true`, sau đó triển khai lại GitHub Pages. Trong **Cá nhân → Nhật ký tiếng Anh**, người dùng có thể bật và xác nhận từng yêu cầu.
