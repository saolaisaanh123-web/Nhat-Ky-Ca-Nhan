# Bảo mật

- Phân quyền RLS giới hạn nhật ký và tệp theo UUID tài khoản. Tắt đăng ký công khai trên dự án Supabase khi cấu hình.
- Nội dung bài viết là văn bản và được React escape. CSP giới hạn nguồn tải tài nguyên. Bucket ảnh là private, giới hạn định dạng và dung lượng.
- Bản nháp và dữ liệu theo dõi lưu bằng IndexedDB. Giai đoạn 1 chưa mã hóa dữ liệu cục bộ bằng PIN. Đăng xuất khỏi tài khoản Supabase sẽ dọn bản nháp và dữ liệu theo dõi của tài khoản khỏi thiết bị. Chế độ dùng trên thiết bị có nút xóa dữ liệu riêng.
- Sau 30 ngày, bài trong thùng rác bị ẩn và không đọc được qua API nhật ký. Tự động xóa vật lý bài và ảnh khỏi hệ thống lưu trữ thuộc công việc tiếp theo.
