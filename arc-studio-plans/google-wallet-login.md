## Implementation Plan: Đăng nhập Google hoặc ví EVM cho OpenWarranty

### Summary
Người dùng chọn một trong hai cách vào app. Một là tạo ví bằng tài khoản Google, ví này do Circle quản lý bằng MPC, người dùng giữ quyền kiểm soát bằng PIN và không cần USDC để neo vì gas được tài trợ. Hai là kết nối ví EVM có sẵn như hiện tại. Cả hai đều neo được sự kiện lên Arc Testnet, và địa chỉ ví vẫn là "người kiểm soát hồ sơ".

### Architecture
- Blockchain: Arc Testnet (5042002), vẫn dùng contract `OpenWarrantyRegistry` đã deploy. Địa chỉ ví Google là SCA (ERC-4337), và `msg.sender` của contract là địa chỉ SCA đó.
- Contract: không đổi.
- Wallet (hai đường):
  - EVM: giữ ConnectKit và wagmi như hiện tại, ví tự ký.
  - Google: ví user-controlled của Circle. Luồng gồm lấy device token, đăng nhập Google OAuth, tạo ví SCA trên `ARC-TESTNET`, đặt PIN, rồi lấy địa chỉ.
- Lớp phiên chung `useSession()` trả về `{ kind: 'evm' | 'circle' | null, address, isConnected, logout }`. Toàn bộ app đọc địa chỉ từ đây thay vì gọi thẳng `useAccount`. Ví Google và ví EVM có hai địa chỉ khác nhau nên là hai workspace tách biệt, và app ghi rõ điều này.
- Neo bằng ví Google: backend dựng challenge `anchorEvent` bằng `createUserTransactionContractExecutionChallenge` (callData tạo bằng viem); frontend gọi `sdk.execute(challengeId)` để người dùng nhập PIN; backend chờ giao dịch xong rồi trả `txHash`; frontend đọc receipt trên Arc và kiểm tra log `EventAnchored`. Chỉ khi đó mới hiện `CONFIRMED`, cùng quy tắc như ví EVM.
- Backend: mở rộng `server/index.ts` (Bun) với các route `/circle/*`, đi qua proxy `/api` đã có. `CIRCLE_API_KEY` chỉ nằm ở server. Server chỉ dựng challenge cho đúng hàm `anchorEvent` của đúng contract registry và kiểm tra ví thuộc về người dùng đó. Có giới hạn tần suất theo IP.
- Token phiên: `userToken` và `encryptionKey` lưu trong cookie `SameSite=Strict`, `Secure`, hết hạn sau 55 phút, không lưu trong localStorage.
- Gas: SCA dùng Gas Station của Circle. Bước 1 phải kiểm tra Arc Testnet có hỗ trợ SCA và Gas Station; nếu không, dừng và hỏi người dùng có chuyển sang EOA (tự nạp USDC bằng faucet) không.
- Frontend: màn hình đăng nhập có hai thẻ "Đăng nhập với Google" và "Kết nối ví EVM". Thanh trên hiện huy hiệu Google hoặc EVM và nút Đăng xuất cho phiên Google.

### Rủi ro cần biết
1. Preview chạy trong iframe và Google không cho OAuth trong iframe. App phát hiện và hiện nút "Mở trong tab mới để đăng nhập Google".
2. Origin phải khớp tuyệt đối. Nếu hostname Preview đổi giữa các phiên, phải cập nhật lại Google và Circle Console.
3. Sandbox không đăng nhập Google và không nhập PIN được, nên người dùng là người thử luồng đăng nhập thật. Backend và logic được kiểm tra bằng curl và typecheck.
4. Mất tài khoản Google hoặc PIN là mất ví, không ai khôi phục được. App phải nói rõ điều này.

### Hướng dẫn lấy thông tin (người dùng làm)
Hostname Preview của phiên này: `i58a8agaiyc5j4fpc95eb.preview.studio.arc.io`.

A. Circle Console (console.circle.com)
1. Đăng nhập, chọn môi trường Testnet.
2. API Keys: tạo key mới, sao chép thành `CIRCLE_API_KEY`.
3. Wallets, User Controlled, Configurator: sao chép App ID thành `VITE_CIRCLE_APP_ID`.
4. Authentication Methods, Social Logins, Google: dán Google Client ID (làm bước C trước).
5. Nếu Console hỏi Allowed Domain hoặc Domain Name, nhập hostname Preview.

B. Gas Station (Console)
1. Tạo policy cho `ARC-TESTNET` (nếu không có trong danh sách thì báo lại).
2. Thêm phương thức thanh toán nếu Console yêu cầu.

C. Google Cloud Console (console.cloud.google.com)
1. Tạo project mới.
2. APIs & Services, OAuth consent screen: External, điền tên app, thêm email vào Test users.
3. Credentials, Create credentials, OAuth client ID, Web application.
4. Authorized JavaScript origins: `https://i58a8agaiyc5j4fpc95eb.preview.studio.arc.io`.
5. Authorized redirect URIs: `https://i58a8agaiyc5j4fpc95eb.preview.studio.arc.io`.
6. Sao chép Client ID thành `VITE_GOOGLE_CLIENT_ID` và dán vào Circle ở bước A4.

Không dán key hay secret vào chat; build agent sẽ yêu cầu nhập khi cần.

### Files to Create/Modify
1. `server/circle.ts` (mới): các hàm Circle phía server: device token, khởi tạo người dùng và ví SCA, danh sách ví, dựng challenge neo, trạng thái giao dịch. Chỉ chấp nhận `anchorEvent` của contract registry.
2. `server/index.ts` (sửa): thêm route `/circle/*`, kiểm tra đầu vào, giới hạn tần suất, trả lỗi rõ khi thiếu `CIRCLE_API_KEY`.
3. `src/lib/circleSession.ts` (mới): SDK web của Circle, đăng nhập Google, cookie phiên, tạo ví và PIN, đăng xuất.
4. `src/lib/session.tsx` (mới): `SessionProvider` và `useSession()` gộp ví Google và ví EVM.
5. `src/lib/anchor.ts` (sửa): tách bước gửi giao dịch thành hai nhánh (ví EVM ký trực tiếp, ví Google đi qua challenge và PIN); bước xác nhận receipt và log giữ nguyên.
6. `src/lib/useRecords.ts`, `src/App.tsx`, `src/components/Shell.tsx`, `src/components/NetworkGuard.tsx`, `src/pages/Flowchart.tsx` (sửa): đọc địa chỉ từ `useSession()`; `NetworkGuard` chỉ chạy với ví EVM.
7. Nơi chứa `ConnectGate` hiện tại (sửa): hai thẻ đăng nhập, phát hiện iframe và nút mở tab mới, trạng thái từng bước.
8. `src/components/GoogleLoginCard.tsx` (mới): các bước đăng nhập Google và cảnh báo mất tài khoản là mất ví.
9. `src/i18n/en.ts`, `src/i18n/vi.ts` (sửa): chuỗi mới song ngữ.
10. `src/docs/content.vi.ts`, `src/docs/content.en.ts`, `docs/OpenWarranty.md` (sửa): hai cách đăng nhập, mô hình khóa ví Google, khôi phục, rủi ro.
11. `src/lib/seqDef.ts`, `src/lib/flowText.ts` (sửa nhỏ): ghi chú "Google hoặc ví EVM" ở bước kết nối ví.
12. `.env`, `vite.config.ts` (kiểm tra): `VITE_CIRCLE_APP_ID`, `VITE_GOOGLE_CLIENT_ID`, `nodePolyfills()` nếu chưa có.
13. `README.md`, `AGENTS.md` (sửa): biến môi trường mới và cách chạy.

### Build Sequence
1. Kiểm tra Arc Testnet hỗ trợ ví SCA user-controlled và Gas Station; nếu không, dừng và hỏi.
2. Hướng dẫn người dùng làm các bước A, B, C và nhận 3 giá trị cấu hình.
3. Viết `server/circle.ts` và route `/circle/*`, chạy lại backend, kiểm tra bằng curl (thiếu key, đầu vào sai, contract lạ đều bị từ chối).
4. Viết `circleSession.ts`.
5. Viết `session.tsx` và chuyển các nơi dùng `useAccount` sang `useSession`.
6. Làm màn hình đăng nhập hai thẻ và phát hiện iframe.
7. Sửa `anchor.ts` thêm nhánh ví Google.
8. Cập nhật i18n, Docs, flowchart, README, AGENTS.
9. Chạy lint và typecheck; người dùng mở tab mới và thử đăng nhập Google, tạo ví, đặt PIN, thêm sản phẩm mẫu, neo một sự kiện.

### Done When
- [ ] Màn hình đăng nhập có hai lựa chọn: Google và ví EVM.
- [ ] Đăng nhập Google tạo được ví SCA trên Arc Testnet và hiện địa chỉ trên thanh trên.
- [ ] Ví EVM vẫn hoạt động như trước.
- [ ] Neo bằng ví Google không cần USDC và chỉ hiện `CONFIRMED` sau khi đọc được log `EventAnchored` đúng contract.
- [ ] Hồ sơ và nhật ký hoạt động tách theo địa chỉ ví.
- [ ] `CIRCLE_API_KEY` chỉ nằm ở server, không xuất hiện trong mã frontend hay log.
- [ ] Server từ chối mọi challenge không phải `anchorEvent` của contract registry.
- [ ] Trong Preview, người dùng thấy hướng dẫn mở tab mới để đăng nhập Google.
- [ ] Màn hình tạo ví nói rõ mất Google hoặc PIN là mất ví.
- [ ] Giao diện song ngữ đầy đủ, tab Docs và README đã cập nhật.
- [ ] Lint và typecheck sạch.
