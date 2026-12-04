# The Archive · Nhật ký của riêng tôi

Nhật ký cá nhân bằng tiếng Việt với giao diện scrapbook. Giai đoạn 1 có trang chính, nhật ký, ảnh đính kèm, bản nháp và thùng rác. Cảm xúc, thói quen và các chỉ số hằng ngày được lưu trên thiết bị.

## Chạy trên máy

Cần Node.js 24 và npm.

```sh
npm ci
npm run dev
```

Mở địa chỉ mà Vite hiển thị. Chọn **Dùng trên thiết bị** nếu bạn chưa cấu hình Supabase. Hãy dùng dữ liệu hư cấu khi thử trên thiết bị chia sẻ.

## Kiểm thử và triển khai

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Xem [hướng dẫn cài đặt Supabase và GitHub Pages](docs/SETUP.md), [kiến trúc](docs/ARCHITECTURE.md), [bảo mật](docs/SECURITY.md) và [kiểm thử](docs/TESTING.md).
