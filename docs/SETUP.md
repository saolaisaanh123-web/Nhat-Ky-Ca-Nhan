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

Lần đầu mở website mới, mỗi tài khoản đưa dữ liệu IndexedDB hiện có vào outbox. Bản ghi theo ngày, từng bản nháp và từng nhóm cài đặt có dấu thời gian riêng. Chế độ **Dùng trên thiết bị** có kho riêng. Muốn chuyển dữ liệu giữa chế độ thiết bị và tài khoản, xuất ZIP trong kho cũ rồi nhập ZIP sau khi đăng nhập.

Trong **Cá nhân → Sao lưu bài nhật ký**, **Sao lưu ngay** xuất ZIP v3 (đọc được ZIP v2) có `archive.json`, ảnh và sticker. Có nhắc mỗi tuần hoặc mỗi tháng khi mở trang Cá nhân. Nhập ZIP giữ ID bài và bỏ qua bản đã có, kể cả khi chạy lại sau lỗi. Bản xuất cũ dạng JSON vẫn đọc được. ZIP có giới hạn 100 MB. Bản sao chứa thông tin riêng tư dạng đọc được.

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

### Giai đoạn 2 trên Supabase

1. Xuất ZIP và kiểm tra đang ở đúng dự án Supabase. Mở **SQL Editor → New query**.
2. Chọn **Primary Database** trong menu cạnh nút **Run**. Dán toàn bộ `supabase/migrations/20261205010000_daily_tracking.sql` và chạy. Nếu quản lý migration bằng CLI, dùng `supabase db push` theo lịch sử migration của dự án.
3. Chạy câu kiểm tra bên dưới trong tab SQL khác. Kỳ vọng ba cột bảng có tên tương ứng, `sticker_column` và `private_bucket` đều là `true`.

```sql
select to_regclass('public.habits') as habits,
       to_regclass('public.habit_logs') as habit_logs,
       to_regclass('public.legacy_activity') as legacy_archive,
       exists (
         select from information_schema.columns
         where table_schema = 'public' and table_name = 'entries'
           and column_name = 'sticker_placements'
       ) as sticker_column,
       exists (
         select from storage.buckets
         where id = 'journal-stickers' and public = false
       ) as private_bucket;
```

**Dữ liệu cũ.** Các bản ghi ngày và ZIP cũ vẫn đọc được. Migration sao chép bước chân và ly nước đã đồng bộ sang `legacy_activity` theo tài khoản/ngày, đồng thời tạo lại lịch sử thói quen đã tích từ dữ liệu hiện có. Hai chỉ số cũ được giữ nguyên đơn vị và không được cộng vào chi tiêu hay chống đẩy. Dữ liệu chỉ có trên thiết bị vẫn đi cùng ZIP. Các ảnh từng chọn rõ ràng cho trang chủ vẫn hiển thị, còn bộ gợi ý được ẩn mặc định.

**Rollback.** Xuất ZIP v3 trước, sau đó triển khai lại frontend ở commit `94df3cf` nếu cần khôi phục giao diện Giai đoạn 1. Giữ các bảng, trigger, cột sticker và bucket mới trên Supabase để bảo toàn dữ liệu. Khi chạy lại Giai đoạn 2, dữ liệu tiếp tục được đọc từ cùng dự án. Dùng frontend Giai đoạn 2 để nhập ZIP v3.

### Checklist Giai đoạn 2 trên iPhone Safari

- Thêm thói quen có biểu tượng. Tích hôm nay, về ngày trước, kiểm tra chuỗi và tỷ lệ 7/30 ngày, rồi sửa tên và lưu trữ. Mở lại lịch sử và kiểm tra dấu tích cũ.
- Thêm hai khoản chi, một khoản có ghi chú và danh mục. Nhập thử 0 và số lẻ. Kiểm tra bàn phím số, tổng VND và biểu đồ ở các khoảng ngày, 7 ngày và 30 ngày.
- Nhấn +5, +10, thêm set tùy chỉnh, sửa số cái và hoàn tác set cuối. Tải lại và kiểm tra tổng ngày cùng mục tiêu trong trang Cá nhân.
- Tải PNG và ảnh HEIC dưới 2 MB. Kiểm tra xem trước, đổi tên, chọn ảnh trang chủ. Dán vào bài, kéo và đổi cỡ, lưu bài rồi xóa sticker khỏi thư viện. Mở lại bài và kiểm tra ảnh vẫn còn.
- Mở cùng tài khoản ở thiết bị thứ hai, kiểm tra dữ liệu đã đồng bộ. Thử mở sticker đã tải khi mất mạng. Xuất ZIP và nhập lại, kiểm tra bài và sticker không trùng.

### Giai đoạn 3 trên Supabase

1. Xuất ZIP. Chạy `supabase/migrations/20261205020000_trash_cleanup.sql` trong **SQL Editor → New query → Primary Database**, hoặc dùng CLI nếu dự án đã được liên kết và quản lý migration qua CLI.
2. Mở **Authentication → Sign In / Providers** và kiểm tra **Allow new users to sign up** đang tắt và provider **Email** đang bật. Dùng tài khoản đã tạo trước để thử đăng nhập. Cấu hình local tắt đăng ký riêng với dự án online.
3. Tạo một chuỗi ngẫu nhiên ít nhất 32 ký tự. Trong **Edge Functions → Secrets**, lưu chuỗi đó với tên `TRASH_CLEANUP_SECRET`. Trong **Vault**, lưu chính chuỗi đó dưới tên `archive_trash_cleanup_secret`, và lưu Project URL dưới tên `archive_project_url`. Giữ giá trị riêng tư.
4. Triển khai function `trash-cleanup` từ `supabase/functions/trash-cleanup/index.ts`. Với CLI đã liên kết, chạy `supabase functions deploy trash-cleanup --no-verify-jwt`. Nếu tạo tại Dashboard, đặt tên đúng, dán nội dung file và tắt **Verify JWT**. Function tự xác thực bằng secret ở bước 3.
5. Chạy `supabase/ops/schedule-trash-cleanup.sql` trong Primary Database. Tác vụ chạy phút 17 mỗi giờ theo UTC và xử lý tối đa 100 bài cùng 100 tệp mỗi lượt. Kiểm tra Cron và Edge Function Logs sau lần chạy đầu. Để kiểm tra cấu hình trong SQL Editor, chạy `select jobname, schedule, active from cron.job where jobname = 'archive-trash-cleanup';`.

**Rollback.** Tạm dừng lịch bằng `select cron.unschedule('archive-trash-cleanup');` nếu lịch đã được tạo, rồi triển khai frontend ở commit `d08adb5`. Giữ bảng, trigger và hàng đợi trên Supabase để ngăn bản ngoại tuyến khôi phục mục đã xóa. Các bài đã xóa vĩnh viễn chỉ có thể phục hồi nội dung từ bản sao lưu có trước khi xóa. Muốn nhập lại một bài đã xóa từ ZIP lên Supabase, tạo bài mới từ nội dung sao lưu để dùng UUID mới. Có thể triển khai lại frontend Giai đoạn 3 và chạy lại script lập lịch để tiếp tục.

### Checklist Giai đoạn 3 trên iPhone Safari

- Trong **Cá nhân**, bật PIN và chọn 1 phút. Thử khóa ngay, mở lại bằng PIN đúng, nhập PIN sai, để ứng dụng nền hơn 1 phút rồi quay lại. Tải lại trang cũng phải yêu cầu PIN.
- Dùng **Chia sẻ → Thêm vào MH chính**. Mở biểu tượng mới khi đang có mạng, tải lại một lần, sau đó bật chế độ máy bay. Viết bài có ảnh, đóng rồi mở lại ứng dụng. Bật mạng, mở lại app và kiểm tra bài đã xuất hiện ở thiết bị khác.
- Dùng bài thử đã sao lưu. Chuyển bài vào thùng rác, hủy xác nhận xóa một lần rồi xác nhận. Kiểm tra bài biến mất và không thể khôi phục bằng thiết bị thứ hai.
- Kiểm tra bucket `entry-images` vẫn private. Sau lượt dọn rác thành công, kiểm tra ảnh chỉ dùng bởi bài thử đã được xóa.

### Giai đoạn 4 trên Supabase

1. Xuất ZIP trước khi đổi phiên bản. Trên dự án dùng Supabase, chạy `supabase/migrations/20261205030000_entry_gallery.sql` trong **SQL Editor → New query → Primary Database** trước khi triển khai giao diện. File SQL thêm cột `entries.extra_images` và cập nhật quy trình dọn ảnh. Các bài trước đây vẫn dùng ảnh chính đã lưu.
2. Sau khi SQL chạy thành công, kiểm tra cột mới bằng câu lệnh sau. Kết quả cần là một dòng `extra_images`.

```sql
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'entries'
  and column_name = 'extra_images';
```

- Một bài có tối đa 6 ảnh. Mỗi ảnh mới giới hạn 20 MB trước khi nén. App thu cạnh dài xuống tối đa 1.600 px và thử giảm tiếp kích thước nếu cần. HEIC được chuyển ngay trong trình duyệt. Lần tải bộ giải mã đầu tiên cần mạng.
- **Sao lưu ngay** xuất ZIP v4 có đủ ảnh bài viết, bản nháp và sticker. App đọc được ZIP v2/v3 và JSON cũ. Tệp JSON chỉ có ảnh chính, vì vậy dùng ZIP nếu cần sao lưu đủ ảnh.
- Trong **Cá nhân → Hiển thị**, chọn Sáng, Tối hoặc Theo thiết bị. Lựa chọn được lưu riêng trong trình duyệt. Trong **Phân tích**, tổng kết tính từ thứ Hai hoặc ngày đầu tháng đến ngày chọn. Heatmap hiển thị 26 tuần, chạm ô để mở nhật ký theo ngày.
- **Rollback.** Tải ZIP v4, sau đó triển khai frontend từ commit `9b434d0` nếu cần quay về Giai đoạn 3. Giữ nguyên cột `extra_images`, tài nguyên Storage, trigger và hàm dọn rác. Phiên bản cũ đọc được ảnh chính, ảnh bổ sung trở lại khi triển khai Giai đoạn 4. Dùng Giai đoạn 4 để nhập ZIP v4.

### Checklist Giai đoạn 4 trên iPhone Safari

- Tạo bài với một PNG và một HEIC, xem trước, ghi nháp, tải lại, lưu bài và gỡ riêng một ảnh. Thử thêm bảy ảnh để kiểm tra giới hạn.
- Mở lịch tháng, chọn ô có bài và ô có màu cảm xúc. Thử **Hôm nay** và **Tất cả ngày**. Trong **Phân tích**, chuyển tuần/tháng rồi chạm ô heatmap để mở đúng ngày.
- Dùng nút định dạng, xem trước đoạn trích dẫn, lưu bản tiếng Anh rồi đọc hai bản. Kiểm tra mục **Ngày này năm trước** với một bài có ngày thích hợp.
- Chọn giao diện Tối, mở lại ứng dụng, kiểm tra lịch, bộ chọn ảnh và màn hình khóa PIN. Trên máy tính, so sánh vùng nhật ký hôm nay và theo dõi ở bố cục hai cột.
- Xuất ZIP, nhập vào hồ sơ thử và kiểm tra đủ ảnh. Thử thao tác với bài thử sau khi thiết bị có mạng trở lại.
