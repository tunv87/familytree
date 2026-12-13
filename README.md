# Gia phả 🌳

Cây gia phả và lịch âm dương cho cả dòng họ. Chạy trên web, cài lên màn hình chính iPhone như app;
chữ to, ít bước cho ông bà. Xem được cả khi mất mạng.

**Link:** https://giaphagiadinh.com/

## Dùng thế nào

**Người nhập liệu (quản trị)** — cần tài khoản Google, nên làm trên Safari/Chrome hoặc máy tính:

1. Cài đặt ⚙️ → **Đăng nhập Google**.
2. Trang chủ → **Tạo gia phả mới** → đặt tên → nhập **thủy tổ** (người đầu tiên).
3. Ở trang mỗi người: **Thêm con / Thêm vợ chồng / Thêm cha / Thêm mẹ**, **Sửa**, **Sửa quan hệ**
   (khi nhập nhầm cha mẹ hoặc cần nối hai người có sẵn thành vợ chồng), **Xoá**.
4. Ngày sinh/mất nhập theo **âm hoặc dương lịch**, biết đến đâu nhập đến đó (chỉ năm cũng được).
   Ngày giỗ tự tính theo âm lịch của ngày mất.

**Người thân (xem)** — không cần tài khoản:

- Quản trị vào **Mời người thân** → cho quét **mã QR** hoặc **Gửi link** qua Zalo/Messenger.
- Mở link bằng Safari → nút Chia sẻ → **Thêm vào MH chính**.

**Các màn chính**

| Màn           | Có gì                                                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Cây gia phả   | Toàn cây, kéo/chụm để zoom, thu gọn nhánh, tìm tên, xem theo nhánh, **in PDF A4/A3**                                    |
| Danh sách     | Theo đời, tìm tên không cần dấu                                                                                         |
| Lịch âm dương | Lịch tháng có ngày âm, Tết/rằm/mùng 1, giỗ & sinh nhật, **ngày lễ theo quốc gia**, sắp tới 30 ngày, đổi ngày âm ↔ dương |
| Mời           | Mã QR, gửi/chép link, đổi tên gia phả                                                                                   |

**Ngôn ngữ:** nút **VN | EN** trên thanh tiêu đề mọi màn. Lần đầu mở, app theo ngôn ngữ của máy.

**Ngày lễ:** Cài đặt → **Quốc gia** (Việt Nam và 11 nước đông kiều bào). Có thể **bật thêm** ngày lễ
nước khác (vd VN + Mỹ) và **thêm ngày lễ riêng** (âm/dương, hằng năm hoặc một lần — chỉ lưu trên máy).
Trên lịch: Tết tô đỏ, ngày lễ khác tô vàng.

**Cập nhật lịch nghỉ VN mỗi năm:** khi Chính phủ công bố (thường vào mùa thu), thêm năm mới vào
`src/calendar/holidays/vnOfficial.ts` (khoảng nghỉ Tết, ngày nghỉ bù/hoán đổi) rồi push — app đã cài
tự nhận. Năm chưa có thì app tự tính theo Bộ luật Lao động.

Gặp lỗi: Cài đặt → **Nhật ký lỗi** → Chép nhật ký → gửi cho người làm app
(hoặc bấm 5 lần vào tiêu đề trang chủ).

## Chạy trên máy

```bash
npm install
npm run dev            # http://localhost:5173/  (dùng Firebase thật)
```

Thử với Firebase giả lập, không đụng dữ liệu thật (cần Java 11+):

```bash
npm run emulators      # terminal 1
npm run dev:emu        # terminal 2
```

Mở trên iPhone cùng mạng Wi-Fi: dùng địa chỉ `Network:` mà Vite in ra.

## Kiểm thử

```bash
npm run lint && npm run typecheck
npm test               # unit: âm lịch (Tết 2020–2030, mọi ngày 1900–2100), ngày giỗ, quan hệ, xếp cây, chia trang PDF
npm run test:rules     # Firebase security rules (emulator)
npm run e2e            # Playwright giả lập iPhone + emulator; ảnh mọi màn ở test-results/screens/
npm run test:pwa       # app đã cài tự nhận bản mới
```

## Firebase (project `vb2-familytree`)

- Realtime Database (Singapore) → tab **Rules** → dán nội dung `database.rules.json` → **Publish**.
  Mỗi lần file rules đổi phải dán lại (hoặc `npx firebase deploy --only database`).
- Authentication → Sign-in method: bật **Google** và **Anonymous**.
- Authentication → Settings → **Authorized domains**: thêm `giaphagiadinh.com` (và `www.giaphagiadinh.com`).
- Config web nằm trong `.env.production` (công khai; dữ liệu được bảo vệ bởi rules).

Phân quyền: ai có link dòng họ (mã ngẫu nhiên 20 ký tự) thì xem được; chỉ quản trị đăng nhập
Google mới sửa được. Không ai liệt kê được danh sách các dòng họ.

## Deploy

Push lên `main` → workflow _Deploy_ build và đăng lên GitHub Pages (Settings → Pages → Source:
GitHub Actions; Custom domain: `giaphagiadinh.com`, bật Enforce HTTPS). Tên miền nằm trong
`public/CNAME`. App đã cài trên điện thoại tự cập nhật khi mở lại.

Đổi icon: sửa `public/icon.svg` rồi chạy `npm run icons`.

## Cấu trúc

```
src/app/       trang chủ, cài đặt, nhật ký lỗi, màn báo lỗi
src/family/    tạo/mở gia phả, danh sách, hồ sơ, thêm/sửa người, sửa quan hệ, mời
src/tree/      xếp cây (layout.ts), vẽ SVG, kéo/zoom, in PDF (pdfPlan, drawTree, exportPdf)
src/calendar/  lịch tháng, giỗ & sinh nhật; holidays/ = ngày lễ 12 nước + lịch nghỉ chính thức VN
src/data/      Firebase, gia phả đang mở (+ bản lưu offline), ngày tháng, quan hệ
src/lib/       âm lịch (lunar.ts), logger, PWA, localStorage
src/i18n/      tiếng Việt + tiếng Anh (đủ mọi câu; nút VN | EN ở src/ui/LangSwitch.tsx)
e2e/           Playwright
tests-rules/   test security rules
```

## SEO & trang hướng dẫn tĩnh

- `index.html`: meta/Open Graph, JSON-LD (`WebApplication` + `FAQPage`) và một khối giới thiệu + FAQ
  nằm sẵn trong `#root` — bot không chạy JS (GPTBot, PerplexityBot…) đọc được; React thay nó khi app
  chạy. Sửa câu hỏi FAQ thì sửa **cả** JSON-LD lẫn phần chữ cho khớp.
- `public/robots.txt`, `public/sitemap.xml` (thêm trang mới thì thêm vào sitemap, cập nhật `lastmod`).
- Trang hướng dẫn HTML tĩnh (dùng chung `public/huong-dan.css`):
  `cach-lam-gia-pha-dong-ho.html`, `cach-xung-ho-vai-ve-trong-ho.html`, `quan-ly-ngay-gio-am-lich.html`.
  Không nằm trong cache offline của PWA (`globIgnores` / `navigateFallbackDenylist` trong `vite.config.ts`).
- Ảnh chia sẻ `public/og-image.png`: `node scripts/make-og-image.mjs`.
