## Implementation Plan: Lưu ảnh lên Supabase Storage (mã hóa phía người dùng)

### Summary
Ảnh thiết bị và ảnh hóa đơn hiện chỉ nằm trong trình duyệt. Kế hoạch này mã hóa từng ảnh bằng khóa sao lưu của bạn rồi lưu vào bucket riêng tư của Supabase, qua Edge Function có xác thực ví. Khi khôi phục sao lưu trên máy mới, ảnh được tải về và giải mã. Khi tạo liên kết passport, bạn có thể tùy chọn kèm ảnh bìa.

### Architecture
- **Mã hóa:** dùng chính khóa AES-GCM đã mở khóa bằng mật khẩu sao lưu, mỗi tệp một IV ngẫu nhiên. Định dạng tệp: `[phiên bản][IV 12 byte][bản mã + thẻ xác thực]`. Chỉ ảnh đầy đủ (khoảng 1280 px) được tải lên. Ảnh nhỏ được tạo lại trên máy sau khi tải về.
- **Lưu trữ:** bucket `media` riêng tư, không có policy nào, nên chỉ Edge Function (service role) truy cập được. Đường dẫn đối tượng là `u/<địa chỉ ví>/<docId>`.
- **Xác thực:** dùng lại phiên sao lưu hiện có. Ví EVM ký thông điệp, ví Google chứng minh bằng `userToken` của Circle. Phiên 15 phút gắn với địa chỉ ví, gửi qua header `x-backup-session`.
- **Giao thức** (thêm vào function `api`):
  - `PUT /media/:docId`: thân là byte thô, tối đa 700 KB mỗi tệp (cổng Edge từ chối request gần 1 MB). Hạn mức mỗi ví: 300 tệp và 50 MB. Trả 413 hoặc 429 khi vượt.
  - `GET /media/:docId`: tải tệp mã hóa. `GET /media`: liệt kê `{docId, size}` để biết ảnh nào còn thiếu. `DELETE /media/:docId` và `DELETE /media` (xóa mọi ảnh của ví).
  - Ảnh không bao giờ ghi đè: `docId` là UUID không đổi, nên không có xung đột giữa các thiết bị.
- **Đồng bộ lên:** khi đã mở khóa mật khẩu sao lưu, ảnh chưa có trên máy chủ được tải lên tự động (tuần tự, tối đa 2 ảnh cùng lúc, có tiến độ). Nếu chưa mở khóa, ảnh vẫn chỉ nằm trên máy như hiện nay.
- **Đồng bộ xuống:** sau khi khôi phục sao lưu, app so các tài liệu `hasImage` với IndexedDB và tải về những ảnh còn thiếu. Ảnh nào tải lỗi thì hiện ô trống kèm nút thử lại, không chặn việc khôi phục.
- **Xóa:** nút "Xóa bản sao lưu" xóa luôn ảnh trên máy chủ. "Đặt lại dữ liệu demo" khóa sao lưu trước rồi xóa ảnh cục bộ như hiện tại.
- **Ảnh bìa trong passport (tùy chọn, mặc định tắt):**
  - Khi bật, app mã hóa ảnh nhỏ (360 px, tối đa 150 KB) bằng một khóa ngẫu nhiên mới, tải lên `POST /media/public` (giới hạn theo IP, tự hết hạn sau 180 ngày như liên kết rút gọn).
  - Khóa và mã ảnh nằm trong dữ liệu passport, vốn đã được mã hóa trong liên kết rút gọn, nên máy chủ không đọc được.
  - Chỉ hoạt động với liên kết rút gọn. Liên kết dài dự phòng không kèm ảnh.
  - Người xem thấy ảnh ở đầu trang passport. Nếu tải lỗi thì bỏ qua và trang vẫn hoạt động.
- **Dev và production:** máy chủ Bun cục bộ dùng thư mục `data/media/` (cùng giao diện `MediaStore`), production dùng Supabase Storage. Cùng một handler như các phần trước.
- **Quyền riêng tư:** Supabase thấy địa chỉ ví, `docId`, kích thước và thời điểm, không thấy nội dung ảnh. Mất mật khẩu sao lưu là mất ảnh đã lưu trên máy chủ.

### Rủi ro cần biết
1. Mất mật khẩu sao lưu là mất ảnh trên máy chủ. Màn hình sao lưu phải nói rõ.
2. Gói miễn phí của Supabase có giới hạn dung lượng tệp và có thể tạm dừng project khi không hoạt động. Hạn mức 50 MB mỗi ví giúp kiểm soát, nhưng tổng dung lượng của dự án vẫn cần theo dõi.
3. Ảnh bìa passport ai có liên kết cũng xem được, vì vậy mặc định tắt và có cảnh báo khi bật.
4. Tải lên lần đầu có thể chậm nếu có nhiều ảnh, nên cần hiện tiến độ và cho phép tạm dừng.

### Files to Create/Modify
1. `supabase/migrations/0002_media.sql` (mới): bucket `media` riêng tư, bảng `media_objects(address, doc_id, size, created_at)` để tính hạn mức, bảng `public_media(id, size, expires_at)`, bật RLS và thu hồi quyền `anon`.
2. `supabase/functions/_shared/media.ts` (mới): các route `/media/*` và `/media/public/*`, kiểm tra kích thước, hạn mức, định dạng `docId`, giới hạn tần suất.
3. `supabase/functions/_shared/stores.ts`, `store-file.ts`, `store-supabase.ts`, `router.ts` (sửa): thêm `MediaStore` và nối route.
4. `src/lib/backup.ts` (sửa): thêm `encryptBytes` và `decryptBytes` dùng khóa đã mở khóa.
5. `src/lib/media.ts` (mới): gọi API ảnh, `syncUp`, `syncDown`, tiến độ, thử lại, tạo ảnh bìa công khai.
6. `src/lib/backupState.ts` (sửa): kích hoạt `syncUp` sau khi mở khóa và sau mỗi lần lưu, `syncDown` sau khi khôi phục, xóa ảnh khi xóa bản sao lưu.
7. `src/lib/images.ts` (sửa): thêm hàm liệt kê ảnh cục bộ và `putFromBlob` để lưu ảnh tải về (tạo lại ảnh nhỏ).
8. `src/components/BackupCard.tsx` (sửa): dòng trạng thái ảnh (đã đồng bộ x/y, đang tải), nút "Đồng bộ ảnh", cảnh báo mất mật khẩu.
9. `src/lib/passport.ts`, `src/lib/shortlink.ts` (sửa): thêm trường `cv` (mã ảnh và khóa) vào dữ liệu passport.
10. `src/components/tabs/ShareTab.tsx` (sửa): công tắc "Kèm ảnh bìa" (mặc định tắt, kèm cảnh báo, chỉ bật khi có ảnh bìa và dùng liên kết rút gọn).
11. `src/pages/Passport.tsx` (sửa): hiện ảnh bìa ở đầu trang, xử lý lỗi êm.
12. `src/i18n/en.ts`, `src/i18n/vi.ts`, `src/docs/en.ts`, `src/docs/vi.ts`, `docs/OpenWarranty.md` (sửa): chuỗi song ngữ, mô tả những gì Supabase thấy, cảnh báo mật khẩu.
13. `scripts/deploy-supabase.ts` (sửa): chạy migration mới và deploy lại function.
14. `scripts/test-api.ts` (sửa): kiểm tra tải lên, tải xuống, quá cỡ, quá hạn mức, sai phiên, ảnh công khai.
15. `README.md`, `AGENTS.md`, `.env.example` (sửa): mô tả tính năng và hạn mức.

### Build Sequence
1. Viết migration 0002 và chạy qua Supabase từ sandbox, rồi xác nhận bucket riêng tư và RLS.
2. Viết `_shared/media.ts` cùng `MediaStore` (file và Supabase), nối vào router. Kiểm tra trên máy chủ Bun cục bộ.
3. Deploy lại function và chạy kiểm tra tích hợp với function thật: tải lên và tải xuống khứ hồi, sai chữ ký trả 401, tệp quá 700 KB trả 413, quá hạn mức trả 429, người khác không đọc được ảnh của ví bạn.
4. Viết `encryptBytes`, `decryptBytes` và `media.ts`. Kiểm tra mã hóa khứ hồi bằng script Bun (sai mật khẩu thì giải mã thất bại, sửa một byte thì thất bại).
5. Nối `syncUp` và `syncDown` vào `backupState`, cập nhật `images.ts`.
6. Làm giao diện trong `BackupCard` (trạng thái ảnh, nút đồng bộ, tiến độ).
7. Làm ảnh bìa passport: tải lên công khai, trường `cv`, công tắc trong `ShareTab`, hiển thị trong `Passport`.
8. Cập nhật i18n, Docs, README, AGENTS. Chạy lint và typecheck. Build và deploy bản thử.

### Done When
- [ ] Bucket `media` riêng tư và các bảng mới đã bật RLS, `anon` không có quyền.
- [ ] Ảnh tải lên Supabase chỉ ở dạng mã hóa. Tải về và giải mã đúng bằng mật khẩu sao lưu. Mật khẩu sai hoặc tệp bị sửa thì giải mã thất bại.
- [ ] Mỗi ví chỉ đọc, ghi, xóa được ảnh của chính nó. Phiên sai hoặc hết hạn trả 401.
- [ ] Kiểm tra giới hạn: tệp quá 700 KB, quá 300 tệp hoặc 50 MB trên mỗi ví bị từ chối với thông báo rõ.
- [ ] Khi mở khóa sao lưu, ảnh chưa có trên máy chủ tự động tải lên và hiện tiến độ. Khi chưa mở khóa, ảnh vẫn nằm trên máy như cũ.
- [ ] Khôi phục sao lưu trên máy mới tải ảnh về và hiển thị đúng ở Tổng quan, Sản phẩm, Tài liệu và trang chi tiết. Ảnh lỗi không chặn việc khôi phục.
- [ ] "Xóa bản sao lưu" xóa cả ảnh trên máy chủ.
- [ ] Công tắc "Kèm ảnh bìa" mặc định tắt. Khi bật với liên kết rút gọn, người xem thấy ảnh bìa. Liên kết dài dự phòng không kèm ảnh. Ảnh công khai hết hạn sau 180 ngày.
- [ ] Máy chủ chỉ thấy bản mã. `SUPABASE_ACCESS_TOKEN` và khóa Circle không xuất hiện trong mã giao diện hay log.
- [ ] Preview vẫn chạy được qua máy chủ Bun cục bộ.
- [ ] Giao diện song ngữ đầy đủ, Docs và README đã cập nhật. Lint và typecheck sạch.
