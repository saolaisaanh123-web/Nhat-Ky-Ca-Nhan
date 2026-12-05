# Kiểm thử

- Vitest kiểm tra ngày địa phương, tìm tiếng Việt không dấu và hạn khôi phục của thùng rác.
- Playwright kiểm tra bản nháp, CRUD, ảnh, tìm kiếm, thói quen, cảm xúc, chỉ số, sao lưu, PWA ngoại tuyến, song ngữ và lịch sử chỉnh sửa ở kích thước iPhone SE và Pixel 5 bằng Chromium. Chạy `npm run build` rồi `npm run test:e2e`. Để dùng Chromium hệ thống, đặt `ARCHIVE_CHROMIUM` thành đường dẫn tệp thực thi.
- `supabase start` và `supabase test db` chạy kiểm thử hai tài khoản và phân quyền sở hữu dữ liệu, gồm kho ảnh.
- Kiểm tra trên iPhone Safari và Android Chrome thật thuộc giai đoạn hoàn thiện.
