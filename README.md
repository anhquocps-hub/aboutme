# Hồ sơ 3D – Huỳnh Anh Quốc

Trang tĩnh (Three.js + esbuild). `npm run build` tạo thư mục `dist/` gồm `index.html` (đã nhúng model, font), 2 file CV PDF, ảnh chia sẻ `og.png`.

## Cấu trúc
- `src/data.js` – nội dung các phần (VI/EN), link GitHub/LinkedIn/Facebook → **sửa nội dung ở đây**
- `src/main.js` – code 3D, tương tác, cuộn
- `src/template.html` – giao diện, CSS, thẻ meta/OG
- `assets/` – model `mannequin_avatar.glb`, font, CV PDF (thay file mới cùng tên để cập nhật CV), `og.png`
- `tools/gen_mannequin.py` – script sinh lại model (không cần khi deploy)
- `build.mjs` – gộp mọi thứ vào `dist/`

## Chạy thử trên máy
```
npm install
npm run build
npx serve dist
```

## Deploy tự động với Cloudflare Pages (CI/CD)
1. Tạo repo GitHub, đẩy toàn bộ thư mục này lên (`node_modules` và `dist` đã được ignore).
2. Vào dash.cloudflare.com → **Workers & Pages** → **Create** → **Pages** → **Connect to Git** → chọn repo.
3. Cấu hình build:
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - (Biến môi trường tùy chọn: `NODE_VERSION = 20`; file `.node-version` đã có sẵn)
4. **Save and Deploy**. Bạn nhận link dạng `tên-project.pages.dev`.

Từ đó: sửa file → `git push` → Cloudflare tự build và deploy (nhánh `main` là bản chính, nhánh/PR khác có link xem thử riêng).

## Bản đang chạy
Trang hiện deploy bằng Cloudflare **Worker** (build `npm run build`, deploy `npx wrangler deploy`), cấu hình trong `wrangler.jsonc` (phục vụ thư mục `dist/`):
https://aboutme.anhquocps.workers.dev

Nếu đổi domain, sửa `og:url` và `og:image` trong `src/template.html` cho khớp link mới.

## Cập nhật CV
Nguồn CV nằm trong `cv/` (`CV_VI.html`, `CV_EN.html`, `cv.css`, khổ A4 một trang). Sửa HTML, mở bằng Chrome/Edge → In (Ctrl+P) → Lưu dưới dạng PDF (bật "Đồ hoạ nền", lề "Không"), rồi lưu đè `assets/CV_Huynh_Anh_Quoc_VI.pdf` và `assets/CV_Huynh_Anh_Quoc_EN.pdf` (giữ nguyên tên) và push.
