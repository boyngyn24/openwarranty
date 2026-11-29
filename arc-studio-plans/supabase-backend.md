## Implementation Plan: Supabase cho link chia sẻ, backend serverless và sao lưu hồ sơ mã hóa

### Summary
Chuyển phần backend (link rút gọn, đăng nhập Google qua Circle) từ máy chủ Bun cục bộ sang Supabase Edge Functions và Postgres, để app chạy được trên Vercel mà không cần máy chủ riêng. Đồng thời thêm sao lưu hồ sơ mã hóa phía người dùng, gắn với địa chỉ ví và mở khóa bằng mật khẩu sao lưu do người dùng đặt. Supabase chỉ giữ bản mã.

### Architecture
- Hosting: giao diện React tĩnh trên Vercel. Backend là một Edge Function tên `api` (Deno) trên Supabase với các route `/shares`, `/circle/*`, `/backup/*`. Database là Postgres của Supabase.
- Một mã cho dev và production: logic nằm trong `supabase/functions/_shared/` dưới dạng hàm chuẩn web `(Request) => Response`; hai bộ chuyển đổi: máy chủ Bun hiện tại (lưu trữ file, giữ Preview chạy) và `Deno.serve` của Supabase (Postgres). Lưu trữ đi qua các giao diện `ShareStore`, `BackupStore`, `RateLimiter`.
- RLS bật trên mọi bảng, không policy, thu hồi quyền của `anon`; chỉ Edge Function (service role) đọc ghi được.
- Schema (`supabase/migrations/0001_openwarranty.sql`): `shares(id, ct, created_at, expires_at)` (tối đa 96 KB, hết hạn 180 ngày); `backups(address, blob, rev, size, updated_at)` (một bản mỗi địa chỉ ví chữ thường, tối đa 1 MB); `rate_limits(bucket, window_start, n)` kèm hàm `hit_rate_limit`; dọn hết hạn bằng `pg_cron` nếu có, nếu không thì lazy.
- Link chia sẻ: giữ nguyên thiết kế (AES-GCM trong trình duyệt, khóa sau dấu `#`), chỉ đổi nơi lưu sang bảng `shares`.
- Route Circle: chuyển nguyên logic; vẫn chỉ dựng challenge `anchorEvent` của registry và kiểm tra ví thuộc người dùng; `CIRCLE_API_KEY` là secret của Supabase. Nếu SDK Circle không chạy trên Deno thì gọi thẳng REST API của Circle bằng fetch.
- Sao lưu hồ sơ:
  - Mã hóa: mật khẩu qua PBKDF2-SHA256 (từ 600.000 vòng, muối 16 byte) ra khóa AES-GCM 256. Nội dung gồm sản phẩm, nhật ký hoạt động, cài đặt của ví đó, kể cả muối từng sự kiện. Mật khẩu tối thiểu 12 ký tự, chỉ giữ trong bộ nhớ phiên.
  - Xác thực chủ ví: nonce không trạng thái (HMAC của địa chỉ và thời hạn). Ví EVM ký thông điệp nonce, server kiểm tra bằng viem `verifyMessage` (hỗ trợ ERC-1271 qua Arc RPC). Ví Google gửi `userToken`, server hỏi Circle địa chỉ có thuộc người dùng không, không lưu token. Kết quả là session token ngắn hạn (15 phút) gắn địa chỉ.
  - Giao thức: `GET /backup` trả bản mã và `rev`; `PUT /backup` nhận `expectedRev`, sai thì 409; `DELETE /backup`.
  - Khôi phục: mặc định Gộp (hợp nhất sản phẩm theo `id`, sự kiện theo `eventKey`, ưu tiên `CONFIRMED` và chuỗi dài hơn), có tùy chọn Thay thế và màn hình tóm tắt thay đổi.
  - Tự động sao lưu: thủ công cộng tự động sau mỗi thay đổi (chờ 5 giây) khi đã mở khóa mật khẩu trong phiên; trạng thái hiện rõ; xung đột 409 thì dừng tự động và hỏi.
- Frontend: `src/lib/api.ts` là nơi gọi API duy nhất; địa chỉ gốc từ `VITE_API_BASE` (mặc định `/api`, production là địa chỉ Edge Function) và gửi kèm khóa `anon`. CORS theo `ALLOWED_ORIGINS`.
- Vercel: `vercel.json` chuyển `/p/...`, `/passport`, `/products/...` về `index.html`.
- Wallet: không đổi (Google qua Circle hoặc EVM qua ConnectKit).
- Quyền riêng tư: Supabase thấy địa chỉ ví, kích thước, thời điểm, IP trong log; không thấy nội dung hồ sơ.

### Rủi ro cần biết
1. Mất mật khẩu sao lưu là mất bản sao lưu, không ai khôi phục được.
2. Gói miễn phí của Supabase tạm dừng project khi không hoạt động; link chia sẻ có thể ngừng mở được cho đến khi bật lại.
3. SDK Circle trên Deno chưa được kiểm chứng; có phương án REST dự phòng.
4. Khi deploy phải cập nhật địa chỉ mới của app vào Google Cloud Console, Circle Console và `ALLOWED_ORIGINS`.
5. Dữ liệu cũ trong `data/shares.json` là dữ liệu thử và không được chuyển sang.

### Việc người dùng cần làm
1. Tạo project Supabase miễn phí.
2. Tạo Personal Access Token (supabase.com/dashboard/account/tokens), tự thêm vào `.env` thành `SUPABASE_ACCESS_TOKEN` (bí mật, không dán vào chat).
3. Thêm giá trị công khai vào `.env`: `SUPABASE_PROJECT_REF`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
4. Khi có địa chỉ Vercel, cập nhật vào Google, Circle và `ALLOWED_ORIGINS`.

### Files to Create/Modify
1. `supabase/migrations/0001_openwarranty.sql` (mới): bảng, RLS, thu hồi quyền `anon`, hàm giới hạn tần suất, dọn hết hạn.
2. `supabase/functions/_shared/` (mới): `router.ts`, `cors.ts`, `shares.ts`, `circle.ts`, `backup.ts`, `session.ts`, `stores.ts`.
3. `supabase/functions/api/index.ts` (mới): bộ chuyển đổi `Deno.serve` dùng Postgres.
4. `supabase/functions/deno.json` (mới): ánh xạ import cho `viem`, `@supabase/supabase-js`, SDK Circle.
5. `server/index.ts` (sửa): bộ chuyển đổi Bun dùng lưu trữ file, gọi chung logic `_shared`; `server/circle.ts` gộp vào `_shared/circle.ts`.
6. `src/lib/api.ts` (mới): hàm gọi API dùng chung.
7. `src/lib/shortlink.ts`, `src/lib/circleSession.ts` (sửa): dùng `api.ts`.
8. `src/lib/backup.ts` (mới): mã hóa PBKDF2 và AES-GCM, phiên xác thực chủ ví, API sao lưu, hàm gộp.
9. `src/lib/backupState.ts` (mới): trạng thái khóa mở, tự động sao lưu có debounce, xung đột.
10. `src/components/BackupCard.tsx` (mới): đặt hoặc nhập mật khẩu, nút Sao lưu và Khôi phục, tóm tắt thay đổi, trạng thái.
11. `src/pages/Settings.tsx` (sửa): thêm `BackupCard`.
12. `src/lib/activity.ts`, `src/components/ActivityTimeline.tsx` (sửa): loại hoạt động sao lưu và khôi phục.
13. `src/i18n/en.ts`, `src/i18n/vi.ts` (sửa): chuỗi mới song ngữ.
14. `src/docs/en.ts`, `src/docs/vi.ts`, `docs/OpenWarranty.md` (sửa): sao lưu, những gì Supabase thấy, rủi ro mất mật khẩu.
15. `vercel.json` (mới): chuyển đường dẫn về `index.html`.
16. `scripts/deploy-supabase.ts` (mới): chạy migration, đặt secret (đọc `CIRCLE_API_KEY` từ `.env` không in ra, tạo `BACKUP_HMAC_SECRET`), deploy function.
17. `scripts/test-api.ts` (mới): kiểm tra tích hợp cho server cục bộ và function đã deploy.
18. `.env.example`, `README.md`, `AGENTS.md`, `.gitignore` (sửa): biến môi trường và cách chạy.

### Build Sequence
1. Chờ người dùng thêm `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` vào `.env`.
2. Viết migration SQL và chạy qua Supabase từ sandbox; xác nhận bảng và RLS.
3. Tách logic hiện có (link chia sẻ, Circle) thành `_shared` kèm giao diện lưu trữ; giữ máy chủ Bun làm bộ chuyển đổi để Preview không hỏng; chạy lại kiểm tra cũ.
4. Viết bộ chuyển đổi Supabase và lưu trữ Postgres; deploy function `api`, đặt secret, thử SDK Circle trên Deno (lỗi thì chuyển sang REST).
5. Viết `api.ts`, đổi link chia sẻ và route Circle sang gọi qua nó; kiểm tra cả hai chế độ.
6. Viết route `/backup/*` (nonce, phiên EVM và Google, GET, PUT có `expectedRev`, DELETE), giới hạn kích thước và tần suất.
7. Viết `backup.ts` và `backupState.ts`.
8. Làm `BackupCard`, gắn vào Settings, thêm hoạt động, i18n, Docs.
9. Viết `scripts/test-api.ts` và chạy với function thật: link chia sẻ khứ hồi, sao lưu và khôi phục bằng khóa EVM thử nghiệm, sai chữ ký 401, sai `rev` 409, quá kích thước 413, vượt tần suất 429.
10. Thêm `vercel.json`, README, AGENTS; chạy lint và typecheck; người dùng thử sao lưu và khôi phục trong Preview.

### Done When
- [ ] Migration chạy xong, các bảng bật RLS và không có quyền cho `anon`.
- [ ] Function `api` đã deploy; link chia sẻ rút gọn hoạt động qua Supabase và khứ hồi đúng với khóa sau dấu `#`.
- [ ] Đăng nhập Google qua Circle (device token, khởi tạo ví, dựng challenge neo, tra giao dịch) hoạt động qua Edge Function.
- [ ] Server từ chối mọi challenge không phải `anchorEvent` của contract registry.
- [ ] Sao lưu và khôi phục hoạt động cho cả ví EVM và ví Google; Supabase chỉ chứa bản mã; mật khẩu không rời trình duyệt.
- [ ] Xung đột khi sao lưu từ hai thiết bị được báo thay vì ghi đè; khôi phục kiểu Gộp không làm mất sự kiện đã neo.
- [ ] Tự động sao lưu chạy sau mỗi thay đổi khi đã mở khóa và hiện đúng trạng thái.
- [ ] Màn hình đặt mật khẩu nói rõ mất mật khẩu là mất bản sao lưu.
- [ ] `CIRCLE_API_KEY` và `SUPABASE_ACCESS_TOKEN` không xuất hiện trong mã giao diện, log hay kho mã.
- [ ] Preview vẫn chạy qua máy chủ Bun.
- [ ] `vercel.json` có sẵn và các đường dẫn chia sẻ không bị 404.
- [ ] Giao diện song ngữ đầy đủ, Docs và README đã cập nhật; lint và typecheck sạch.
