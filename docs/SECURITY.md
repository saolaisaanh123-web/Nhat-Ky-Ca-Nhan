# Bảo mật

- Phân quyền RLS giới hạn nhật ký và tệp theo UUID tài khoản. Tắt đăng ký công khai trên dự án Supabase khi cấu hình.
- Nội dung bài viết là văn bản và được React escape. CSP giới hạn nguồn tải tài nguyên. Bucket ảnh là private, giới hạn định dạng và dung lượng.
- Bản nháp, bản sao dữ liệu theo dõi và hàng đợi được lưu bằng IndexedDB. Có nút xóa dữ liệu trình duyệt riêng với xác nhận.
- Sau 30 ngày, bài trong thùng rác bị ẩn qua giao diện và API người dùng. Quy trình xóa vật lý được mô tả ở Giai đoạn 3.

## Đồng bộ Giai đoạn 1

`account_records` có RLS theo `auth.uid()`. RPC chạy bằng quyền người gọi, lấy UUID từ phiên Auth và chỉ thay bản ghi khi `updated_at` mới hơn. Thiết bị giữ bản cũ khi nhận bản mới hơn khác trên máy chủ. Sai lệch đồng hồ có thể ảnh hưởng thứ tự ưu tiên. Bản sao ZIP chứa nội dung nhật ký, dữ liệu theo dõi, avatar và sticker dạng đọc được.

Đăng xuất kết thúc phiên Auth trên thiết bị. IndexedDB giữ dữ liệu theo UUID và hàng đợi chưa gửi để có thể tiếp tục khi đăng nhập lại đúng tài khoản. Trình duyệt dùng chung cần được quản lý như thiết bị có chứa dữ liệu cá nhân. Tính riêng tư của kho ảnh phụ thuộc vào bucket private và chính sách Storage hiện hành.

### Giai đoạn 2

- `habits`, `habit_logs` và `legacy_activity` chỉ cho người dùng đọc hàng mang UUID của tài khoản. Trigger cập nhật các bảng trong cùng giao dịch với bản ghi đã qua RLS của hàng đợi Giai đoạn 1. Người dùng không có quyền ghi trực tiếp vào các bảng này.
- Bucket `journal-stickers` là private. Các thao tác Storage kiểm tra thư mục đầu là UUID đăng nhập. Sau lần tải đầu, ảnh được cache trong IndexedDB theo tài khoản. ZIP chứa bản sao ảnh riêng tư dạng đọc được.
- Xóa trong thư viện tạo dấu xóa đồng bộ. Sticker đã dán là bản sao nằm trong bài và tiếp tục hiển thị. File nguồn trên Storage được giữ lại, do đó xóa thư viện không phải xóa vĩnh viễn ảnh. Giới hạn dung lượng áp dụng cho từng ảnh.
- Bộ giải mã HEIC chạy trong trình duyệt qua WebAssembly. Lần mở bộ giải mã đầu tiên cần mạng. CSP cấp quyền biên dịch WebAssembly và chạy worker từ blob cục bộ, ảnh nguồn không được chuyển qua dịch vụ chuyển đổi bên ngoài.
- Xung đột giữa hai thiết bị vẫn theo bản ghi và dấu thời gian như Giai đoạn 1. Các thay đổi đồng thời trên cùng một ngày có thể chọn phiên bản mới hơn, bản còn lại được lưu để đối chiếu.

## Giai đoạn 3

- **PIN chỉ khóa giao diện.** Mỗi tài khoản và trình duyệt có cài đặt riêng. Web Crypto tạo bộ xác minh PBKDF2–SHA-256 với salt ngẫu nhiên. Máy tránh lưu PIN thô nhưng IndexedDB, ảnh cache và ZIP vẫn có thể đọc được. Giới hạn thử PIN trong giao diện chỉ có tác dụng trong phiên hiện tại.
- Chúng tôi giữ mô hình đồng bộ Giai đoạn 1. Mã hóa đầu cuối cần thiết kế quản lý khóa, khôi phục khi mất khóa và nâng cấp dữ liệu cũ. Bản này chưa mã hóa đầu cuối. Khóa màn hình và mã hóa thiết bị của hệ điều hành giúp bảo vệ dữ liệu cục bộ.
- Service worker chỉ lưu tài nguyên ứng dụng. Dữ liệu nhật ký ngoại tuyến ở IndexedDB theo tài khoản. Hàng đợi gửi khi ứng dụng mở lại, khi có mạng hoặc được đưa lên màn hình. Khi ứng dụng đã đóng, hệ điều hành có thể dừng tiến trình.
- RPC xóa yêu cầu người dùng sở hữu bài, bài đã vào thùng rác và bản ghi chưa thay đổi. Bản ghi đã xóa có một dấu UUID để thiết bị cũ không tạo lại cùng ID. Chỉ service role chạy dọn toàn dự án. Function dọn ảnh gọi Storage API và chỉ xác nhận hàng đợi sau khi Storage báo thành công. Ảnh còn được bài hoặc bản nháp khác tham chiếu được giữ lại.
- Bản sao ZIP đã xuất, cache của thiết bị ngoại tuyến và lịch sử cục bộ trên thiết bị khác có thể còn dữ liệu. Xóa thư viện sticker và xóa bài có vòng đời khác nhau. Ảnh sticker trong thư viện không bị xóa theo bài.
- Cấu hình local dùng `[auth] enable_signup = false` để chặn tạo tài khoản công khai và bật provider Email cho tài khoản sẵn có. Cài đặt dự án thật phải được xác nhận trong Supabase Dashboard. Khóa dọn rác lưu trong Edge Function Secrets và Vault. Không lưu khóa quản trị hoặc khóa dọn dẹp trong frontend, Git hay bản ZIP.

## Giai đoạn 4

- Gallery dùng bucket private `entry-images` với thư mục UUID. SQL giới hạn số đường dẫn bổ sung và xác minh đường dẫn thuộc tài khoản của bài. Tác vụ dọn rác giữ ảnh vẫn được bài hoặc bản nháp khác tham chiếu.
- Nén ảnh và HEIC chạy trong trình duyệt trước khi tải lên. Bản nháp ngoại tuyến và ZIP chứa ảnh dạng đọc được. Quyền truy cập ảnh và dữ liệu đồng bộ vẫn dựa vào tài khoản Supabase.
- Trình đọc Markdown dùng chung cho bản gốc và bản dịch, bỏ HTML và tải ảnh hoặc liên kết nhúng. Các bộ tổng kết được tính từ dữ liệu nhật ký ứng dụng đã tải.
