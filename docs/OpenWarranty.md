# OpenWarranty: tài liệu giới thiệu

Phiên bản demo trên Arc Testnet. Giao diện song ngữ Việt/Anh.

## 1. OpenWarranty là gì

OpenWarranty là ứng dụng quản lý bảo hành cá nhân cho thiết bị điện tử. Mỗi thiết bị có một hồ sơ gồm thông tin mua hàng, hóa đơn, thời hạn bảo hành, lịch sử sửa chữa và dòng thời gian vòng đời.

Điểm khác với một bảng tính hay ứng dụng ghi chú: các sự kiện quan trọng có thể được **neo** lên blockchain Arc Testnet dưới dạng một "dấu vân tay". Sau này bất kỳ ai cũng có thể kiểm tra hồ sơ có bị sửa sau khi neo hay không, mà không cần tin vào người đưa hồ sơ.

Hướng phát triển: trở thành "hộ chiếu sản phẩm" (Open Product Passport) đi theo thiết bị khi bán lại. Phiên bản hiện tại là bản quản lý cá nhân.

**Dành cho ai**
- Người dùng muốn gom hóa đơn, hạn bảo hành và lịch sử sửa chữa vào một chỗ.
- Người bán đồ cũ muốn chia sẻ lịch sử thiết bị khi đăng bán.
- Người mua đồ cũ muốn xem lịch sử có sẵn của thiết bị.

**Loại thiết bị hỗ trợ:** điện thoại, máy tính bảng, laptop, máy ảnh, đồng hồ thông minh, thiết bị đeo, thiết bị âm thanh, máy chơi game, phụ kiện.

**Chưa có trong phiên bản này:** chuyển quyền sở hữu giữa tài khoản, tích hợp hãng hoặc nhà bán lẻ, tài khoản thợ sửa chữa, tự động hóa yêu cầu bảo hành, thanh toán, token, NFT, ứng dụng di động riêng.

## 2. Ứng dụng hoạt động như thế nào

### Các thành phần

| Thành phần | Vai trò |
| --- | --- |
| Trình duyệt của bạn | Lưu toàn bộ hồ sơ, tính dấu vân tay, hiển thị giao diện |
| Ví EVM (ví dụ MetaMask) | Là tài khoản quản lý hồ sơ, ký giao dịch neo |
| Ví Google (do Circle quản lý) | Ví tạo từ tài khoản Google, cũng quản lý hồ sơ. Duyệt mỗi lần neo bằng mã PIN, không cần USDC (phí được tài trợ). Mất Google hoặc PIN là mất ví |
| Contract `OpenWarrantyRegistry` | Ghi lại dấu vân tay các sự kiện trên Arc Testnet |
| Arc Testnet | Mạng blockchain, phí gas trả bằng USDC thử nghiệm |

Không có máy chủ nào lưu hồ sơ của bạn. Ngoại lệ duy nhất: khi bạn tạo liên kết chia sẻ rút gọn, một máy chủ nhỏ lưu bản mã hóa của passport.

### Vòng đời của một hồ sơ

1. **Ghi nhận cục bộ.** Mỗi thao tác (đăng ký sản phẩm, mua hàng, bảo hành, sửa chữa, tài liệu, chỉnh sửa, lưu trữ) tạo một **sự kiện vòng đời** trong trình duyệt, ban đầu ở trạng thái "Chưa neo".
2. **Tính dấu vân tay.** Với mỗi sự kiện, ứng dụng trộn từng trường dữ liệu với một giá trị ngẫu nhiên riêng (gọi là "muối") rồi băm lại thành một dấu vân tay duy nhất.
3. **Neo lên Arc.** Bạn bấm **Neo lên Arc**, ví hiện cửa sổ ký giao dịch. Chỉ dấu vân tay và vài mã định danh mờ được gửi lên contract.
4. **Xác nhận.** Ứng dụng chờ giao dịch hoàn tất, đọc nhật ký của contract và kiểm tra đúng sự kiện đó mới hiện **Đã xác nhận trên Arc**. Không có thanh tiến trình giả.
5. **Xác minh.** Ứng dụng tính lại dấu vân tay từ hồ sơ rồi so với giá trị đang lưu trên Arc. Kết quả là **Khớp**, **Không khớp** hoặc **Chưa neo**.
6. **Chia sẻ.** Bạn tạo liên kết passport chỉ đọc, chọn trường nào người xem được thấy. Người nhận tự đối chiếu với Arc mà không cần ví.

### Nguyên tắc chỉ thêm, không ghi đè

Sự kiện đã tạo không bị sửa. Khi bạn cập nhật bảo hành hoặc chỉnh sửa một thông tin, ứng dụng tạo **sự kiện mới** trỏ về sự kiện cũ. Lịch sử luôn đầy đủ.

Contract còn ép thứ tự: sự kiện số 2 chỉ neo được sau sự kiện số 1, tạo thành một chuỗi liên kết không thể chèn hay bỏ qua.

### Nhãn bằng chứng

| Nhãn | Ý nghĩa |
| --- | --- |
| Người dùng tự khai | Do bạn nhập, không có tài liệu đính kèm |
| Có tài liệu đính kèm | Bạn đã đính kèm tài liệu. Ứng dụng **chưa** xác thực tệp hay đơn vị phát hành |
| Đơn vị phát hành xác nhận | Dành cho giai đoạn sau, hiện chưa dùng |

Ứng dụng không gọi dữ liệu tự nhập là "đã xác thực".

### Hai ý nghĩa của chữ "xác nhận"

- "Đã xác nhận trên Arc" nghĩa là dấu vân tay đã được ghi vào blockchain đúng như bạn gửi.
- Nó **không** có nghĩa là thông tin trong hồ sơ là đúng sự thật. Neo chỉ chứng minh hồ sơ không bị đổi kể từ lúc neo.

## 3. Bảo mật và quyền riêng tư

### Dữ liệu nằm ở đâu

| Dữ liệu | Nơi lưu | Có lên blockchain không |
| --- | --- | --- |
| Tên, hãng, model, giá, nơi bán, ghi chú | Trình duyệt của bạn | Không |
| Tệp hóa đơn, phiếu bảo hành | Chỉ lưu tên, dung lượng và dấu vân tay SHA-256, tệp gốc không được tải lên | Không |
| Muối riêng tư | Trình duyệt của bạn | Không |
| Bản mã passport của liên kết rút gọn | Máy chủ liên kết rút gọn, đã mã hóa, không có khóa giải mã | Không |
| Dấu vân tay sự kiện | Trình duyệt và Arc | Có |
| Mã định danh sản phẩm, mã sự kiện, số thứ tự, loại sự kiện | Trình duyệt và Arc | Có |
| Địa chỉ ví neo và thời điểm neo | Arc | Có |

Contract **không** lưu tên, email, serial, IMEI, hóa đơn, ảnh hay nội dung tài liệu.

**Ảnh:** ảnh thiết bị và hóa đơn nằm trên thiết bị của bạn. Khi bạn mở khóa bản sao lưu, ảnh được mã hóa bằng mật khẩu sao lưu rồi lưu trên máy chủ để khôi phục ở máy khác; máy chủ không xem được ảnh. Mỗi ví tối đa 300 ảnh và 50 MB, mỗi ảnh tối đa 700 KB sau khi mã hóa. Ảnh chỉ xuất hiện trong passport khi bạn bật **Kèm ảnh bìa** (ai có liên kết đều xem được, tự xóa sau 180 ngày).

### Vì sao dấu vân tay không lộ thông tin

Mỗi trường dữ liệu được băm cùng một muối ngẫu nhiên riêng, nên người ngoài không thể đoán ngược giá trị (ví dụ thử các mức giá phổ biến) từ dấu vân tay công khai. Muối chỉ nằm ở trình duyệt của bạn và trong liên kết passport bạn tự tạo.

### Ai kiểm soát hồ sơ

- Ví đầu tiên neo một sản phẩm trở thành **người kiểm soát** sản phẩm đó trên contract. Chỉ ví này thêm được sự kiện tiếp theo.
- Contract không có quản trị viên, không có chức năng nâng cấp, không nhận tiền, không có cách chuyển quyền kiểm soát hay xóa.
- Người kiểm soát là tài khoản quản lý bản ghi số. **Đây không phải bằng chứng sở hữu hợp pháp** thiết bị thực tế.
- Khóa riêng của ví không bao giờ đi qua ứng dụng. Ví ký mọi giao dịch.

### Liên kết passport

- Liên kết chia sẻ là **liên kết rút gọn** dạng `/p/mã#khóa`. Passport được mã hóa ngay trong trình duyệt (AES-GCM), chỉ bản mã được gửi lên máy chủ. Khóa giải mã nằm sau dấu `#` nên không bao giờ tới máy chủ, máy chủ không đọc được nội dung.
- Passport chứa các trường bạn **chọn hiện**, kèm muối của các trường đó để người xem kiểm tra được. Trường bị ẩn chỉ xuất hiện dưới dạng dấu vân tay, không thể đọc ngược.
- Người xem thấy ngay các trường cần thiết. Các trường phụ và thông tin xác minh nằm trong cửa sổ **Chi tiết**, chỉ hiện khi bấm vào.
- Nếu dịch vụ liên kết rút gọn không dùng được, ứng dụng tạo liên kết đầy đủ chứa toàn bộ dữ liệu sau dấu `#`. Liên kết này vẫn dùng được nhưng dài.
- Ai có liên kết là xem được các trường đã hiện. Hãy gửi cho người bạn tin tưởng. Mặc định các trường nhạy cảm (đuôi serial, nơi bán, giá, tên tài liệu, chi phí sửa, điều khoản, lý do) được ẩn sẵn.
- Mất phần sau dấu `#` thì không mở được liên kết rút gọn. Hãy sao chép nguyên cả liên kết.

### Giới hạn bạn cần biết

- **Dữ liệu chỉ ở một trình duyệt.** Xóa dữ liệu trình duyệt hoặc đổi máy sẽ mất hồ sơ cục bộ. Hãy **xuất JSON** để sao lưu. Chỉ có dấu vân tay trên Arc là còn mãi, nhưng không đủ để dựng lại nội dung.
- **Metadata công khai.** Ai cũng thấy được ví nào neo, vào lúc nào và số lượng sự kiện của một sản phẩm, dù không thấy nội dung.
- **Tranh giành mã sản phẩm.** Trong lúc giao dịch neo đầu tiên đang chờ, một người quan sát mạng về lý thuyết có thể gửi vội một giao dịch dùng cùng mã sản phẩm để giành quyền kiểm soát. Rủi ro này thấp vì mã sản phẩm là số ngẫu nhiên chưa lộ trước khi neo, nhưng chưa có cơ chế chống hoàn toàn.
- **Không xác thực tài liệu.** Tệp đính kèm chỉ được băm, không được kiểm tra là thật.
- **Chỉ testnet.** Mạng thử nghiệm, USDC thử nghiệm, không dùng tiền thật. Dữ liệu trên testnet có thể bị đặt lại.
- **Chưa được kiểm toán độc lập.** Contract đã qua rà soát tự động và không có phát hiện đáng kể, nhưng đó không thay thế một cuộc kiểm toán của bên thứ ba trước khi dùng thật.

## 4. Hướng dẫn thao tác

### Bắt đầu

1. Chọn **Đăng nhập với Google** (không cần cài gì) hoặc cài một ví EVM như MetaMask rồi bấm **Kết nối ví EVM**.
2. Đăng nhập Google không chạy được trong Preview của Arc Studio (Google chặn khung nhúng): hãy deploy ứng dụng lên địa chỉ công khai rồi đăng nhập ở đó. Ví EVM dùng được ngay trong Preview.
3. Nếu ví ở mạng khác, bấm **Chuyển sang Arc Testnet**.
4. Cần USDC thử nghiệm để trả gas khi neo: dùng nút **Get test USDC** ở thanh bên của Arc Studio.
5. Đổi ngôn ngữ bằng nút **VI | EN** ở thanh trên.

### Đăng ký sản phẩm

1. Vào **Sản phẩm của tôi** hoặc **Tổng quan**, bấm **Thêm sản phẩm**.
2. Điền tên (bắt buộc), danh mục, hãng, model, phiên bản.
3. Chỉ nhập **vài ký tự cuối** của số serial, đừng nhập serial hay IMEI đầy đủ.
4. Điền mục Mua hàng và đính kèm hóa đơn nếu có (chỉ lưu tên, dung lượng và dấu vân tay).
5. Điền mục Bảo hành. Nhập số tháng và ngày bắt đầu, ngày kết thúc sẽ tự tính.
6. Bấm **Tạo hồ sơ**. Có thể bấm **Tải sản phẩm mẫu** để thử nhanh.

### Quản lý một sản phẩm

Mở sản phẩm, có các thẻ:
- **Tổng quan:** thông tin sản phẩm, mua hàng, nhắc hạn, chỉnh sửa thông tin, lưu trữ.
- **Bảo hành:** xem hoặc cập nhật bảo hành. Cập nhật tạo sự kiện mới.
- **Sửa chữa:** thêm lần sửa chữa với sự cố, kết quả, chi phí, hóa đơn.
- **Tài liệu:** thêm thông tin tài liệu và xem dấu vân tay SHA-256.
- **Dòng thời gian:** các sự kiện vòng đời, nơi neo và xác minh.
- **Chia sẻ:** tạo liên kết passport.

Cuối trang có mục **Hoạt động của sản phẩm này** ghi lại từng thao tác bạn làm.

### Nhắc hạn bảo hành

Trong thẻ Tổng quan, bật nhắc hạn và chọn số ngày trước khi hết hạn (60, 30, 14, 7, 3, 1). Cảnh báo hiện ở chuông trên thanh trên, trang **Lịch bảo hành** và mục **Cần chú ý** ở Tổng quan. Nhắc hạn chỉ hiển thị trong ứng dụng, không gửi thông báo ra ngoài.

### Neo sự kiện lên Arc

1. Mở sản phẩm, vào thẻ **Dòng thời gian**.
2. Bấm **Neo lên Arc** ở sự kiện cần neo, hoặc **Neo các sự kiện đang chờ** để neo lần lượt tất cả.
3. Xác nhận giao dịch trong ví.
4. Chờ trạng thái chuyển sang **Đã xác nhận trên Arc**. Có đường dẫn xem giao dịch trên explorer.

Sự kiện phải neo theo đúng thứ tự. Nếu thất bại hoặc bạn hủy ký, sự kiện vẫn nguyên và có thể thử lại.

### Xác minh

- Trong Dòng thời gian: bấm **Xác minh trên Arc** ở từng sự kiện hoặc **Xác minh tất cả sự kiện**.
- Trang **Xác minh Arc** liệt kê mọi sự kiện của mọi sản phẩm và kiểm tra hàng loạt.
- Kết quả: **Khớp**, **Không khớp** (hồ sơ khác với nội dung đã neo) hoặc **Chưa neo**.

### Chia sẻ passport

1. Mở sản phẩm, vào thẻ **Chia sẻ**.
2. Chọn **Tóm tắt công khai** (ẩn trường nhạy cảm) hoặc **Hiện tất cả**, rồi tick hoặc bỏ tick từng trường.
3. Bấm **Tạo liên kết chia sẻ**, sao chép và gửi cho người nhận.
4. Người nhận mở liên kết, không cần ví, và thấy trạng thái khớp với Arc của từng sự kiện.

Để mở một passport bạn nhận được: vào **Passport chia sẻ**, dán liên kết rồi bấm **Mở passport**.

Sự kiện chưa neo sẽ hiện **Chưa neo** với người xem.

### Trang Phân tích

Trang **Phân tích** (mục Nền tảng) cho bạn thấy lịch sử hồ sơ đang đi đâu. Chọn khoảng 3, 6 hoặc 12 tháng ở góc trên rồi xem: tổng số bản ghi so với kỳ trước, bốn số tóm tắt, **Hành trình hồ sơ** (từ đăng ký, ghi mua hàng, ghi bảo hành, neo lên Arc, sự kiện thứ hai đến chia sẻ passport), số bản ghi trung bình mỗi thiết bị theo tháng kể từ lúc đăng ký, và bản đồ nhiệt duy trì hoạt động. Mọi số đều tính từ hồ sơ của bạn trong trình duyệt. Nút **Xuất CSV** tải các bảng này về.

### Sơ đồ quy trình và hoạt động

- Thẻ **Flowchart** vẽ toàn bộ các bước của ứng dụng. Bước nào bạn đã làm sẽ sáng lên, kèm số lần và thời điểm gần nhất.
- Bấm vào một bước để lọc **Dòng thời gian hoạt động** bên dưới theo bước đó hoặc theo sản phẩm.

### Dữ liệu và cài đặt

Vào **Cài đặt**:
- **Xuất dữ liệu (JSON):** sao lưu toàn bộ hồ sơ. Tùy chọn kèm muối riêng tư chỉ nên bật khi bạn lưu file ở nơi an toàn, vì muối cho phép dựng lại liên kết passport.
- **Đặt lại dữ liệu demo:** xóa mọi hồ sơ và nhật ký hoạt động lưu trong trình duyệt cho ví này. Dữ liệu đã neo trên Arc không xóa được.
- Xem thông tin mạng và địa chỉ contract.

### Xử lý sự cố

| Tình huống | Cách xử lý |
| --- | --- |
| Không kết nối được ví | Cài tiện ích ví EVM trong trình duyệt rồi tải lại trang |
| Báo sai mạng | Bấm **Chuyển sang Arc Testnet** |
| Báo không đủ USDC trả gas | Dùng **Get test USDC** ở thanh bên rồi thử lại |
| Báo sản phẩm đã được neo bởi ví khác | Chuyển lại ví đã neo sản phẩm đó |
| Sự kiện kẹt ở "Đang chờ xác nhận" | Mở lại trang, ứng dụng tự kiểm tra lại giao dịch |
| Xác minh báo "Không khớp" | Hồ sơ khác với nội dung đã neo, kiểm tra xem dữ liệu có bị thay đổi sau khi neo |
| Mất hồ sơ sau khi đổi máy | Nhập lại từ bản xuất JSON, dữ liệu cục bộ không tự đồng bộ giữa các máy |

## 5. Thông tin kỹ thuật

- Mạng: Arc Testnet, Chain ID `5042002`
- Contract `OpenWarrantyRegistry`: `0xa08a0958a4989b7bf66186a9cad467c2695f550d`
- Xem trên explorer: https://explorer.testnet.arc.io/address/0xa08a0958a4989b7bf66186a9cad467c2695f550d
- Gas trả bằng USDC. Faucet thử nghiệm: https://faucet.circle.com
- Contract lưu cho mỗi sự kiện: mã sản phẩm, mã sự kiện, dấu vân tay, mã sự kiện trước, số thứ tự, loại sự kiện, thời điểm, địa chỉ ví neo
- Các loại sự kiện: đăng ký sản phẩm, ghi nhận mua hàng, tạo bảo hành, cập nhật bảo hành, ghi nhận sửa chữa, thêm tài liệu, chỉnh sửa bản ghi, lưu trữ sản phẩm
