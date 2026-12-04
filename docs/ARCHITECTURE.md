# Kiến trúc giai đoạn 1

- Vite, React, TypeScript strict, Tailwind, font Patrick Hand và Nunito tự host. Điều hướng dùng trạng thái nội bộ với đường dẫn tài nguyên tương đối để hỗ trợ GitHub Pages.
- `src/model.ts` chứa kiểu dữ liệu và hàm lọc. `src/store.ts` lưu bản nháp và chỉ số trong IndexedDB, lưu bài đã hoàn tất qua Supabase hoặc IndexedDB tùy chế độ.
- `entries` thuộc từng tài khoản Supabase. Kho ảnh riêng tư dùng tiền tố UUID tài khoản và URL ký có thời hạn. Bài đã chuyển vào thùng rác vẫn có thể khôi phục trong 30 ngày.
- Các trường theo dõi nhanh và ảnh đại diện lưu theo tài khoản và thiết bị. Đồng bộ, PWA, ghi âm, công cụ học tiếng Anh và AI nằm trong lộ trình tiếp theo.
