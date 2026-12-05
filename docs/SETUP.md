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

## Giai đoạn 1 — Đồng bộ tài khoản và ZIP

Sau khi sao lưu dự án Supabase, có thể áp dụng `supabase/migrations/20261205000000_account_records.sql` trong **SQL Editor**. Dự án mới chạy các migration theo thứ tự tên tệp. Dự án đã chạy SQL cũ thủ công có thể chạy lại migration idempotent. Workflow GitHub Actions cần ba secrets của Supabase để chạy qua CLI. Lượt 19:51 ngày 04/12/2026 dừng lúc link dự án, trước bước SQL. Workflow mới kiểm tra tên secret còn thiếu và định dạng project ref mà không in giá trị.

Lần đầu mở website mới, mỗi tài khoản đưa dữ liệu IndexedDB hiện có vào outbox. Bản ghi theo ngày, từng bản nháp và từng nhóm cài đặt có dấu thời gian riêng. Chế độ **Dùng trên thiết bị** có kho riêng. Muốn chuyển dữ liệu giữa chế độ thiết bị và tài khoản, xuất ZIP trong kho cũ rồi nhập ZIP sau khi đăng nhập. Bản này giữ nước và bước chân để nâng cấp sang chống đẩy và chi tiêu ở Giai đoạn 2.

Trong **Cá nhân → Sao lưu bài nhật ký**, **Sao lưu ngay** xuất ZIP v2 có `archive.json`, ảnh và sticker. Có nhắc mỗi tuần hoặc mỗi tháng khi mở trang Cá nhân. Nhập ZIP giữ ID bài và bỏ qua bản đã có, kể cả khi chạy lại sau lỗi. Bản xuất cũ dạng JSON vẫn đọc được. ZIP có giới hạn 100 MB. Bản sao chứa thông tin riêng tư dạng đọc được.

### Rollback không xóa dữ liệu

1. Tải ZIP trước. Có thể redeploy phiên bản frontend trước Giai đoạn 1 từ một commit đã xác minh.
2. Giữ nguyên bảng `public.account_records` và bucket ảnh. Bản frontend cũ sẽ bỏ qua bảng này. **Không** chạy `DROP TABLE` hoặc xóa migration khỏi lịch sử đã áp dụng.
3. Khi triển khai lại phiên bản mới, dùng cùng dự án Supabase. Đọc các bản ghi đã đồng bộ và kiểm tra ZIP trước khi thực hiện bất kỳ thao tác dọn dẹp riêng nào.

### Checklist iPhone Safari

- Đăng nhập bằng tài khoản thử có sẵn. **Authentication → Sign In / Providers** phải tắt đăng ký công khai. **Storage → entry-images** phải là private.
- Viết bài thử, đính ảnh, mở lại cùng tài khoản ở trình duyệt khác, chuyển bài vào thùng rác và khôi phục.
- Ghi cảm xúc và tích thói quen. Đóng trình soạn thảo với bản nháp. Sau khi đồng bộ, làm mới trên thiết bị thứ hai và kiểm tra dữ liệu.
- Mở site khi có mạng, tắt mạng, lưu thay đổi, chọn đăng xuất và giữ dữ liệu. Bật lại mạng, đăng nhập cùng tài khoản và kiểm tra thay đổi vẫn còn. Thử lại lựa chọn đồng bộ trước khi đăng xuất.
- Trong Cá nhân, xuất ZIP đến Files. Nhập ZIP hai lần, kiểm tra cùng một bài chỉ xuất hiện một lần và ảnh đính kèm mở được.
