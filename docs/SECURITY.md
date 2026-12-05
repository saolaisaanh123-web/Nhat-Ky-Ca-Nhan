# Bảo mật

- Phân quyền RLS giới hạn nhật ký và tệp theo UUID tài khoản. Tắt đăng ký công khai trên dự án Supabase khi cấu hình.
- Nội dung bài viết là văn bản và được React escape. CSP giới hạn nguồn tải tài nguyên. Bucket ảnh là private, giới hạn định dạng và dung lượng.
- Bản nháp, bản sao dữ liệu theo dõi và hàng đợi được lưu bằng IndexedDB. Có nút xóa dữ liệu trình duyệt riêng với xác nhận.
- Sau 30 ngày, bài trong thùng rác bị ẩn và không đọc được qua API nhật ký. Tự động xóa vật lý bài và ảnh khỏi hệ thống lưu trữ thuộc công việc tiếp theo.

## Đồng bộ Giai đoạn 1

`account_records` có RLS theo `auth.uid()`. RPC chạy bằng quyền người gọi, lấy UUID từ phiên Auth và chỉ thay bản ghi khi `updated_at` mới hơn. Thiết bị giữ bản cũ khi nhận bản mới hơn khác trên máy chủ. Sai lệch đồng hồ có thể ảnh hưởng thứ tự ưu tiên. Bản sao ZIP chứa nội dung nhật ký, dữ liệu theo dõi, avatar và sticker dạng đọc được.

Đăng xuất kết thúc phiên Auth trên thiết bị. IndexedDB giữ dữ liệu theo UUID và hàng đợi chưa gửi để có thể tiếp tục khi đăng nhập lại đúng tài khoản. Trình duyệt dùng chung cần được quản lý như thiết bị có chứa dữ liệu cá nhân. PIN và mã hóa cục bộ thuộc Giai đoạn 3. Tính riêng tư của kho ảnh phụ thuộc vào bucket private và chính sách Storage hiện hành.
