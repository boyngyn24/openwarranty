## Implementation Plan: OpenWarranty

### Summary
OpenWarranty la trinh quan ly bao hanh ca nhan cho thiet bi dien tu (Vietnam-first), huong toi "Open Product Passport". Nguoi dung ket noi vi de quan ly ho so; moi su kien vong doi duoc neo len Arc Testnet bang giao dich do chinh vi nguoi dung ky. Giao dien song ngu Viet/Anh.

### Architecture
- Blockchain: Arc Testnet (chain 5042002) only. Khong cau hinh mainnet (bo `mainnet` khoi src/config.ts). Gas tra bang USDC (faucet.circle.com). Thong tin chain/explorer doc tu `@/onchain-facts`.
- Contract: `OpenWarrantyRegistry` (Solidity), deploy len Arc Testnet. Chi luu du lieu mo (khong luu ten, serial, hoa don).
  - `anchorEvent(bytes32 productKey, bytes32 eventKey, bytes32 commitment, bytes32 prevEventKey, uint32 version, uint8 eventType)`: vi dau tien neo productKey tro thanh controller; cac lan sau phai cung controller; eventKey khong trung; prevEventKey (neu khac 0) phai ton tai va cung productKey; emit `EventAnchored(productKey, eventKey, commitment, prevEventKey, version, eventType, controller, timestamp)`.
  - View: `getEvent(eventKey)`, `controllerOf(productKey)`, `eventCountOf(productKey)`.
  - eventType enum 0..7: PRODUCT_REGISTERED, PURCHASE_RECORDED, WARRANTY_CREATED, WARRANTY_UPDATED, REPAIR_RECORDED, DOCUMENT_ADDED, RECORD_CORRECTED, PRODUCT_ARCHIVED.
- Commitment & selective sharing: moi su kien co snapshot cac truong theo thu tu co dinh; `leaf = keccak256(eventKey, fieldName, value, salt)`; `commitment = keccak256(concat(leaves))`. Passport chi lo cac truong duoc chon kem salt, cac truong an chi chia se leaf hash; nguoi xem tinh lai commitment va doi chieu onchain.
- Data: localStorage theo dia chi vi (han che da neu trong SPEC). File dinh kem chi luu metadata (ten, kich thuoc, SHA-256 tinh o trinh duyet). Passport = link co payload base64 trong URL fragment (mo duoc o trinh duyet khac, khong can vi hay backend).
- Anchor status: LOCAL -> PENDING -> CONFIRMED | FAILED. CONFIRMED chi sau khi waitForTransactionReceipt thanh cong va decode duoc log EventAnchored dung contract + eventKey. Khong co tien trinh gia.
- Verify: doc `getEvent` tu Arc RPC, tinh lai commitment, tra ve MATCH / MISMATCH / NOT_ANCHORED. Chuyen dung chain truoc khi ghi.
- Evidence labels: USER_REPORTED, DOCUMENT_SUPPORTED (tu dong khi co tai lieu dinh kem); ISSUER_VERIFIED chi hien thi "giai doan sau", khong dung duoc. Khong dung chu "verified" cho du lieu tu nhap.
- Append-only: chinh sua tao su kien moi (WARRANTY_UPDATED / RECORD_CORRECTED) tro ve su kien truoc.
- Frontend: React + Tailwind + wagmi + viem + ConnectKit, lucide-react, react-router-dom (HashRouter). Trang passport cong khai doc duoc khi chua ket noi vi. Build agent doc skill frontend-design truoc khi viet UI.
- Wallet: ConnectKit, connector injected(). Dia chi vi la "record controller"; UI ghi ro day khong phai bang chung so huu phap ly.
- Ngoai pham vi: chuyen quyen so huu, tich hop hang/nha ban le, tai khoan tho sua chua, tu dong hoa claim, thanh toan/token/NFT, mobile native.

### Files to Create/Modify
1. contracts/src/OpenWarrantyRegistry.sol: contract dang ky va neo commitment.
2. src/contracts/registry.ts: ABI va dia chi contract sau deploy (dia chi cung ghi vao .env: VITE_REGISTRY_ADDRESS).
3. src/config.ts (sua): chi Arc Testnet, bo mainnet, truyen RPC ro rang.
4. src/main.tsx (sua): Wagmi, QueryClient, ConnectKit, HashRouter, I18nProvider.
5. src/App.tsx (sua): layout, dieu huong, nut ket noi vi, nut doi VI/EN, banner Testnet, routes.
6. src/i18n/index.tsx, src/i18n/vi.ts, src/i18n/en.ts: tu dien song ngu, context, hook useT, luu lua chon.
7. src/lib/types.ts: kieu Product, Warranty, Purchase, Repair, Document, LifecycleEvent, EvidenceLevel, AnchorStatus.
8. src/lib/store.ts: localStorage theo vi, hook useRecords, thao tac append-only, reset demo + du lieu mau co nhan.
9. src/lib/commitment.ts: snapshot chuan, salt, leaf, commitment, productKey, eventKey, payload chia se co chon loc.
10. src/lib/anchor.ts: hook neo (useWriteContract + cho receipt), decode log EventAnchored, dong bo trang thai, doc getEvent de xac minh.
11. src/lib/warranty.ts: trang thai bao hanh, so ngay con lai, nguong nhac.
12. src/lib/export.ts: xuat JSON du lieu cua vi hien tai.
13. src/lib/passport.ts: ma hoa/giai ma link passport, kiem tra payload.
14. src/pages/Dashboard.tsx: danh sach san pham, trang thai bao hanh, canh bao, so su kien chua neo.
15. src/pages/ProductForm.tsx: dang ky san pham, mua hang, dinh kem hoa don (metadata).
16. src/pages/ProductDetail.tsx: tab Bao hanh, Sua chua, Tai lieu, Timeline, Chia se.
17. src/pages/Alerts.tsx: canh bao bao hanh va cai dat nhac han (30/14/7 ngay, trong ung dung).
18. src/pages/Passport.tsx: passport chi doc cho nguoi xem, khong can vi, kem xac minh Arc.
19. src/pages/Settings.tsx: ngon ngu, xuat du lieu, reset demo (co xac nhan).
20. src/components/*: EvidenceBadge, AnchorBadge, Timeline, WarrantyStatus, AnchorButton, VerifyPanel, ShareDialog, NetworkGuard, ConnectGate, TxLink, EmptyState.
21. AGENTS.md (cap nhat): mo hinh du lieu va chinh sach testnet-only.

### Build Sequence
1. Viet OpenWarrantyRegistry.sol, tu kiem tra cac dieu kien (trung eventKey, prev khong hop le, sai controller), bien dich, deploy len Arc Testnet; ghi dia chi + ABI vao src/contracts/registry.ts va .env.
2. Don src/config.ts (chi Arc Testnet) va dung providers trong src/main.tsx.
3. Lam i18n VI/EN va layout chung trong App.tsx (ket noi vi, doi ngon ngu, banner Testnet, NetworkGuard).
4. Lam lop du lieu: types.ts, store.ts, warranty.ts, commitment.ts.
5. Lam dang ky san pham, mua hang, bao hanh; moi thao tac tao su kien vong doi o trang thai LOCAL.
6. Lam sua chua, tai lieu, chinh sua append-only (WARRANTY_UPDATED, RECORD_CORRECTED, PRODUCT_ARCHIVED) va Timeline.
7. Lam Dashboard va trang canh bao/nhac han.
8. Lam neo len Arc: AnchorButton + "Neo tat ca su kien cho" theo thu tu prevEventKey; CONFIRMED chi sau receipt + log; xu ly tu choi ky, thieu USDC (link faucet), sai chain, revert.
9. Lam VerifyPanel doc tu chain va doi chieu commitment (MATCH/MISMATCH/NOT_ANCHORED).
10. Lam chia se passport: chon truong, tao link, Passport.tsx chi doc kem xac minh Arc phia nguoi xem.
11. Lam xuat du lieu va reset demo trong Settings, kem du lieu mau co nhan ro.
12. Ra soat cuoi: van ban song ngu day du, nhan bang chung dung, trang thai loading/loi/trong, kiem tra giao dien di dong, chay build.

### Done When
- [ ] Contract OpenWarrantyRegistry da deploy len Arc Testnet (5042002) va dia chi duoc dung trong ung dung; khong co cau hinh hay giao dich mainnet.
- [ ] Ket noi vi qua ConnectKit; ho so gan voi dia chi vi; doi vi thi thay ho so khac.
- [ ] Dang ky duoc san pham dien tu voi day du thong tin, hoa don (metadata), mua hang, bao hanh, sua chua, tai lieu.
- [ ] Trang thai bao hanh va canh bao sap het han hien thi dung; cai dat nhac han hoat dong trong ung dung.
- [ ] Moi chinh sua tao su kien moi; Timeline hien thi chuoi su kien theo thu tu.
- [ ] Nhan bang chung dung quy tac, khong dung "verified" cho du lieu tu nhap.
- [ ] Neo su kien bang giao dich do vi nguoi dung ky; CONFIRMED chi xuat hien sau khi doc duoc receipt va log EventAnchored; that bai/tu choi duoc xu ly ro rang.
- [ ] Xac minh doc tu Arc RPC va bao dung MATCH / MISMATCH / NOT_ANCHORED.
- [ ] Link passport mo duoc o trinh duyet khac khi chua ket noi vi, chi hien cac truong da chon va van xac minh duoc commitment.
- [ ] Xuat du lieu JSON va reset demo hoat dong, co xac nhan truoc khi xoa.
- [ ] Giao dien song ngu Viet/Anh co nut chuyen va ghi nho lua chon.
- [ ] Khong co tinh nang chuyen quyen so huu hay cac muc ngoai pham vi; ung dung build khong loi va hien thi dung tren di dong.

## Ready to build?
