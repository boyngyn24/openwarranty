import type { DocSection } from './types'

export const docsVi: DocSection[] = [
  {
    id: 'what',
    title: 'OpenWarranty là gì',
    blocks: [
      {
        type: 'p',
        text: 'OpenWarranty là ứng dụng quản lý bảo hành cá nhân cho thiết bị điện tử. Mỗi thiết bị có một hồ sơ gồm thông tin mua hàng, hóa đơn, thời hạn bảo hành, lịch sử sửa chữa và dòng thời gian vòng đời.',
      },
      {
        type: 'p',
        text: 'Điểm khác với bảng tính hay ứng dụng ghi chú: các sự kiện quan trọng có thể được neo lên blockchain Arc Testnet dưới dạng một "dấu vân tay". Sau này bất kỳ ai cũng có thể kiểm tra hồ sơ có bị sửa sau khi neo hay không, mà không cần tin vào người đưa hồ sơ.',
      },
      { type: 'h3', text: 'Dành cho ai' },
      {
        type: 'ul',
        items: [
          'Người dùng muốn gom hóa đơn, hạn bảo hành và lịch sử sửa chữa vào một chỗ.',
          'Người bán đồ cũ muốn chia sẻ lịch sử thiết bị khi đăng bán.',
          'Người mua đồ cũ muốn xem lịch sử có sẵn của thiết bị.',
        ],
      },
      { type: 'h3', text: 'Chưa có trong phiên bản này' },
      {
        type: 'p',
        text: 'Chuyển quyền sở hữu giữa tài khoản, tích hợp hãng hoặc nhà bán lẻ, tài khoản thợ sửa chữa, tự động hóa yêu cầu bảo hành, thanh toán, token, NFT và ứng dụng di động riêng.',
      },
    ],
  },
  {
    id: 'how',
    title: 'Cách hoạt động',
    blocks: [
      {
        type: 'table',
        head: ['Thành phần', 'Vai trò'],
        rows: [
          ['Trình duyệt của bạn', 'Lưu toàn bộ hồ sơ, tính dấu vân tay, hiển thị giao diện'],
          ['Ví EVM (ví dụ MetaMask)', 'Là tài khoản quản lý hồ sơ và ký giao dịch neo'],
          ['Ví Google (do Circle quản lý)', 'Ví tạo từ tài khoản Google, cũng là tài khoản quản lý hồ sơ. Bạn duyệt mỗi lần neo bằng mã PIN, không cần USDC vì phí mạng được tài trợ'],
          ['Contract OpenWarrantyRegistry', 'Ghi lại dấu vân tay các sự kiện trên Arc Testnet'],
          ['Arc Testnet', 'Mạng blockchain, phí gas trả bằng USDC thử nghiệm'],
        ],
      },
      { type: 'p', text: 'Không có máy chủ nào lưu hồ sơ của bạn ở dạng đọc được. Khi dùng các tính năng tương ứng, backend chỉ giữ dữ liệu mã hóa: passport của liên kết rút gọn, bản sao lưu tùy chọn và ảnh đã đồng bộ. Khóa giải mã không được gửi lên máy chủ.' },
      { type: 'h3', text: 'Vòng đời của một hồ sơ' },
      {
        type: 'ol',
        items: [
          'Ghi nhận cục bộ: mỗi thao tác (đăng ký, mua hàng, bảo hành, sửa chữa, tài liệu, chỉnh sửa, lưu trữ) tạo một sự kiện vòng đời trong trình duyệt, ban đầu ở trạng thái "Chưa neo".',
          'Tính dấu vân tay: từng trường dữ liệu được trộn với một giá trị ngẫu nhiên riêng ("muối") rồi băm thành một dấu vân tay duy nhất cho sự kiện.',
          'Neo lên Arc: bạn bấm "Neo lên Arc" và ký giao dịch trong ví. Chỉ dấu vân tay và vài mã định danh mờ được gửi lên contract.',
          'Xác nhận: ứng dụng chờ giao dịch hoàn tất, đọc nhật ký của contract và kiểm tra đúng sự kiện đó thì mới hiện "Đã xác nhận trên Arc". Không có thanh tiến trình giả.',
          'Xác minh: ứng dụng tính lại dấu vân tay từ hồ sơ rồi so với giá trị trên Arc. Kết quả là Khớp, Không khớp hoặc Chưa neo.',
          'Chia sẻ: bạn tạo liên kết passport chỉ đọc và chọn trường nào người xem được thấy. Người nhận tự đối chiếu với Arc mà không cần ví.',
        ],
      },
      { type: 'h3', text: 'Chỉ thêm, không ghi đè' },
      {
        type: 'p',
        text: 'Sự kiện đã tạo không bị sửa. Khi bạn cập nhật bảo hành hoặc chỉnh sửa một thông tin, ứng dụng tạo sự kiện mới trỏ về sự kiện cũ. Contract còn ép thứ tự: sự kiện số 2 chỉ neo được sau sự kiện số 1, tạo thành chuỗi liên kết không thể chèn hay bỏ qua.',
      },
      { type: 'h3', text: 'Nhãn bằng chứng' },
      {
        type: 'table',
        head: ['Nhãn', 'Ý nghĩa'],
        rows: [
          ['Người dùng tự khai', 'Do bạn nhập, không có tài liệu đính kèm'],
          ['Có tài liệu đính kèm', 'Bạn đã đính kèm tài liệu. Ứng dụng chưa xác thực tệp hay đơn vị phát hành'],
          ['Đơn vị phát hành xác nhận', 'Dành cho giai đoạn sau, hiện chưa dùng'],
        ],
      },
      {
        type: 'note',
        text: '"Đã xác nhận trên Arc" nghĩa là dấu vân tay đã được ghi vào blockchain đúng như bạn gửi. Nó không có nghĩa là thông tin trong hồ sơ là đúng sự thật. Neo chỉ chứng minh hồ sơ không bị đổi kể từ lúc neo.',
      },
    ],
  },
  {
    id: 'security',
    title: 'Bảo mật và quyền riêng tư',
    blocks: [
      { type: 'h3', text: 'Dữ liệu nằm ở đâu' },
      {
        type: 'table',
        head: ['Dữ liệu', 'Nơi lưu', 'Lên blockchain'],
        rows: [
          ['Tên, hãng, model, giá, nơi bán, ghi chú', 'Trình duyệt của bạn', 'Không'],
          ['Tệp hóa đơn, phiếu bảo hành', 'Chỉ lưu tên, dung lượng và SHA-256. Tệp gốc không được tải lên', 'Không'],
          ['Ảnh thiết bị và ảnh hóa đơn', 'Lưu trên thiết bị này (IndexedDB). Khi bạn mở khóa bản sao lưu, ảnh được mã hóa bằng mật khẩu sao lưu rồi lưu trên máy chủ để khôi phục ở máy khác. Máy chủ không xem được ảnh. Ảnh chỉ vào passport nếu bạn bật Kèm ảnh bìa', 'Không'],
          ['Muối riêng tư', 'Trình duyệt của bạn', 'Không'],
          ['Bản mã passport của liên kết rút gọn', 'Máy chủ (Supabase), đã mã hóa, không có khóa giải mã', 'Không'],
          ['Bản sao lưu hồ sơ (tùy chọn)', 'Máy chủ (Supabase), mã hóa bằng mật khẩu của bạn, kèm địa chỉ ví', 'Không'],
          ['Dấu vân tay sự kiện', 'Trình duyệt và Arc', 'Có'],
          ['Mã sản phẩm, mã sự kiện, số thứ tự, loại sự kiện', 'Trình duyệt và Arc', 'Có'],
          ['Địa chỉ ví neo và thời điểm neo', 'Arc', 'Có'],
        ],
      },
      { type: 'p', text: 'Contract không lưu tên, email, serial, IMEI, hóa đơn, ảnh hay nội dung tài liệu.' },
      { type: 'h3', text: 'Vì sao dấu vân tay không lộ thông tin' },
      {
        type: 'p',
        text: 'Mỗi trường được băm cùng một muối ngẫu nhiên riêng, nên người ngoài không thể đoán ngược giá trị (ví dụ thử các mức giá phổ biến) từ dấu vân tay công khai. Muối chỉ nằm ở trình duyệt của bạn và trong liên kết passport bạn tự tạo.',
      },
      { type: 'h3', text: 'Ai kiểm soát hồ sơ' },
      {
        type: 'ul',
        items: [
          'Ví đầu tiên neo một sản phẩm trở thành người kiểm soát sản phẩm đó trên contract. Chỉ ví này thêm được sự kiện tiếp theo.',
          'Contract không có quản trị viên, không nâng cấp được, không nhận tiền, không có cách chuyển quyền kiểm soát hay xóa.',
          'Người kiểm soát là tài khoản quản lý bản ghi số. Đây không phải bằng chứng sở hữu hợp pháp thiết bị thực tế.',
          'Khóa riêng của ví không bao giờ đi qua ứng dụng. Ví ký mọi giao dịch.',
          'Ví Google do Circle tạo theo cơ chế MPC: khóa được chia nhỏ, chỉ bạn (qua tài khoản Google và mã PIN) mới ủy quyền được giao dịch. Ứng dụng và Circle không thể tự gửi giao dịch thay bạn. Khóa API của Circle chỉ nằm ở máy chủ, không bao giờ ở trình duyệt.',
          'Sau khi đăng nhập Google, ứng dụng hiển thị tên và email Google của bạn. Chúng chỉ nằm trong một cookie ngắn hạn trên trình duyệt và không được gửi tới máy chủ của chúng tôi.',
          'Nếu bạn mất quyền truy cập tài khoản Google hoặc quên mã PIN, không ai khôi phục được ví Google, kể cả chúng tôi và Circle. Ví Google và ví EVM có địa chỉ khác nhau nên là hai workspace riêng.',
        ],
      },
      { type: 'h3', text: 'Liên kết passport' },
      {
        type: 'ul',
        items: [
          'Với liên kết rút gọn dạng /p/mã#khóa, passport được mã hóa trong trình duyệt bằng AES-GCM. Máy chủ chỉ nhận bản mã; khóa giải mã nằm sau dấu # nên không được gửi trong HTTP request.',
          'Passport chứa các trường bạn chọn hiện, kèm muối của các trường đó để người xem kiểm tra được. Trường bị ẩn chỉ xuất hiện dưới dạng dấu vân tay, không thể đọc ngược.',
          'Người xem thấy ngay các trường cần thiết trên trang. Các trường phụ và thông tin xác minh nằm trong cửa sổ Chi tiết, chỉ hiện khi bấm vào.',
          'Nếu dịch vụ liên kết rút gọn không dùng được, ứng dụng tạo liên kết đầy đủ: payload passport được nén và encode Base64URL sau dấu #, không được mã hóa. Ai có toàn bộ liên kết đều có thể mở các trường bạn đã chọn hiện, vì vậy hãy chia sẻ cẩn thận.',
          'Ai có liên kết là xem được các trường đã hiện, nên chỉ gửi cho người bạn tin tưởng. Mặc định các trường nhạy cảm (đuôi serial, nơi bán, giá, tên tài liệu, chi phí sửa, điều khoản, lý do) được ẩn sẵn.',
          'Mất phần sau dấu # thì không mở được liên kết rút gọn. Hãy sao chép nguyên cả liên kết. Liên kết rút gọn hết hạn sau 180 ngày.',
        ],
      },
      { type: 'h3', text: 'Sao lưu mã hóa' },
      {
        type: 'ul',
        items: [
          'Bản sao lưu được mã hóa ngay trên thiết bị của bạn (AES-256-GCM, khóa sinh từ mật khẩu qua PBKDF2 600.000 vòng). Máy chủ chỉ giữ bản mã, địa chỉ ví, kích thước và thời điểm. Mật khẩu không bao giờ rời trình duyệt và không được lưu ở đâu.',
          'Nếu bạn quên mật khẩu sao lưu, không ai mở được bản sao lưu, kể cả chúng tôi. Hồ sơ trên thiết bị của bạn không bị ảnh hưởng.',
          'Máy chủ chỉ cho đọc hoặc ghi bản sao lưu của một ví sau khi ví đó chứng minh quyền kiểm soát: ví EVM ký một thông điệp, ví Google chứng minh qua Circle.',
          'Khôi phục kiểu Gộp giữ cả hai bên và không bao giờ làm mất một neo đã được xác nhận. Nếu bản sao lưu bị thay đổi từ thiết bị khác, ứng dụng báo xung đột thay vì ghi đè.',
          'Tự động sao lưu bị chặn cho đến khi bạn khôi phục hoặc chọn ghi đè bản sao lưu đã có, để một thiết bị trống không thể xóa bản sao lưu tốt.',
        ],
      },
    ],
  },
  {
    id: 'limits',
    title: 'Giới hạn cần biết',
    blocks: [
      {
        type: 'ul',
        items: [
          'Dữ liệu nằm ở trình duyệt. Xóa dữ liệu trình duyệt hoặc đổi máy sẽ mất hồ sơ cục bộ nếu bạn chưa sao lưu. Hãy bật sao lưu mã hóa trong Cài đặt hoặc xuất JSON để sao lưu. Dấu vân tay trên Arc còn mãi nhưng không đủ để dựng lại nội dung.',
          'Metadata công khai: ai cũng thấy ví nào neo, lúc nào và số lượng sự kiện của một sản phẩm, dù không thấy nội dung.',
          'Tranh giành mã sản phẩm: trong lúc giao dịch neo đầu tiên đang chờ, một người quan sát mạng về lý thuyết có thể gửi vội giao dịch dùng cùng mã sản phẩm để giành quyền kiểm soát. Rủi ro thấp vì mã là số ngẫu nhiên chưa lộ trước khi neo, nhưng chưa có cơ chế chống hoàn toàn.',
          'Không xác thực tài liệu: tệp đính kèm chỉ được băm, không được kiểm tra là thật.',
          'Chỉ testnet: mạng thử nghiệm, USDC thử nghiệm, không dùng tiền thật. Dữ liệu trên testnet có thể bị đặt lại.',
          'Chưa được kiểm toán độc lập: contract đã qua rà soát tự động và không có phát hiện đáng kể, nhưng đó không thay thế kiểm toán của bên thứ ba trước khi dùng thật.',
        ],
      },
    ],
  },
  {
    id: 'guide',
    title: 'Hướng dẫn thao tác',
    blocks: [
      { type: 'h3', text: 'Bắt đầu' },
      {
        type: 'ol',
        items: [
          'Chọn cách đăng nhập: "Đăng nhập với Google" (không cần cài gì, đặt mã PIN một lần) hoặc "Kết nối ví EVM" (cần cài ví như MetaMask).',
          'Đăng nhập Google không chạy được trong Preview của Arc Studio (Google chặn đăng nhập trong khung nhúng). Hãy deploy ứng dụng lên địa chỉ công khai rồi đăng nhập ở đó; ví EVM dùng được ngay trong Preview.',
          'Nếu ví ở mạng khác, bấm "Chuyển sang Arc Testnet".',
          'Với ví EVM, bạn cần USDC thử nghiệm để trả gas khi neo: dùng nút "Get test USDC" ở thanh bên của Arc Studio. Ví Google không cần.',
          'Đổi ngôn ngữ bằng nút VI | EN trên thanh trên.',
        ],
      },
      { type: 'h3', text: 'Đăng ký sản phẩm' },
      {
        type: 'ol',
        items: [
          'Vào "Sản phẩm của tôi" hoặc "Tổng quan", bấm "Thêm sản phẩm".',
          'Điền tên (bắt buộc), danh mục, hãng, model, phiên bản.',
          'Chỉ nhập vài ký tự cuối của serial, đừng nhập serial hay IMEI đầy đủ.',
          'Điền mục Mua hàng và đính kèm hóa đơn nếu có.',
          'Điền mục Bảo hành. Nhập số tháng và ngày bắt đầu, ngày kết thúc tự tính.',
          'Bấm "Tạo hồ sơ". Có thể bấm "Tải sản phẩm mẫu" để thử nhanh.',
        ],
      },
      { type: 'h3', text: 'Quản lý một sản phẩm' },
      {
        type: 'ul',
        items: [
          'Tổng quan: thông tin sản phẩm, mua hàng, nhắc hạn, chỉnh sửa thông tin, lưu trữ.',
          'Bảo hành: xem hoặc cập nhật bảo hành. Cập nhật tạo sự kiện mới.',
          'Sửa chữa: thêm lần sửa với sự cố, kết quả, chi phí, hóa đơn.',
          'Tài liệu: thêm ảnh thiết bị (ảnh đầu tiên làm ảnh bìa), ảnh hóa đơn và xem dấu vân tay SHA-256. Bấm vào ảnh để xem lớn.',
          'Dòng thời gian: các sự kiện vòng đời, nơi neo và xác minh.',
          'Chia sẻ: tạo liên kết passport.',
        ],
      },
      { type: 'h3', text: 'Nhắc hạn bảo hành' },
      {
        type: 'p',
        text: 'Trong thẻ Tổng quan của sản phẩm, bật nhắc hạn và chọn số ngày trước khi hết hạn (60, 30, 14, 7, 3, 1). Cảnh báo hiện ở chuông trên thanh trên, trang Lịch bảo hành và mục Cần chú ý ở Tổng quan. Nhắc hạn chỉ hiển thị trong ứng dụng, không gửi thông báo ra ngoài.',
      },
      { type: 'h3', text: 'Neo sự kiện lên Arc' },
      {
        type: 'ol',
        items: [
          'Mở sản phẩm, vào thẻ Dòng thời gian.',
          'Bấm "Neo lên Arc" ở sự kiện cần neo, hoặc "Neo các sự kiện đang chờ" để neo lần lượt tất cả.',
          'Xác nhận giao dịch trong ví.',
          'Chờ trạng thái chuyển sang "Đã xác nhận trên Arc". Có đường dẫn xem giao dịch trên explorer.',
        ],
      },
      { type: 'p', text: 'Sự kiện phải neo theo đúng thứ tự. Nếu thất bại hoặc bạn hủy ký, sự kiện vẫn nguyên và có thể thử lại.' },
      { type: 'h3', text: 'Xác minh' },
      {
        type: 'ul',
        items: [
          'Trong Dòng thời gian: bấm "Xác minh trên Arc" ở từng sự kiện hoặc "Xác minh tất cả sự kiện".',
          'Trang Xác minh Arc liệt kê mọi sự kiện của mọi sản phẩm và kiểm tra hàng loạt.',
          'Kết quả: Khớp, Không khớp (hồ sơ khác với nội dung đã neo) hoặc Chưa neo.',
        ],
      },
      { type: 'h3', text: 'Chia sẻ passport' },
      {
        type: 'ol',
        items: [
          'Mở sản phẩm, vào thẻ Chia sẻ.',
          'Chọn "Tóm tắt công khai" (ẩn trường nhạy cảm) hoặc "Hiện tất cả", rồi tick hoặc bỏ tick từng trường.',
          'Bấm "Tạo liên kết chia sẻ", sao chép và gửi cho người nhận.',
          'Người nhận mở liên kết, không cần ví, và thấy từng sự kiện có khớp với Arc hay không.',
        ],
      },
      {
        type: 'p',
        text: 'Để mở một passport bạn nhận được: vào Passport chia sẻ, dán liên kết rồi bấm "Mở passport". Sự kiện chưa neo sẽ hiện "Chưa neo" với người xem.',
      },
      { type: 'h3', text: 'Flowchart và hoạt động' },
      {
        type: 'p',
        text: 'Tab Flowchart vẽ toàn bộ các bước của ứng dụng. Bước nào bạn đã làm sẽ sáng lên kèm số lần và thời điểm gần nhất. Bấm vào một bước để lọc Dòng thời gian hoạt động bên dưới theo bước đó hoặc theo sản phẩm.',
      },
      { type: 'h3', text: 'Dữ liệu và cài đặt' },
      {
        type: 'ul',
        items: [
          'Xuất dữ liệu (JSON): sao lưu toàn bộ hồ sơ. Chỉ bật tùy chọn kèm muối riêng tư khi bạn lưu file ở nơi an toàn, vì muối cho phép dựng lại liên kết passport.',
          'Đặt lại dữ liệu demo: xóa mọi hồ sơ và nhật ký hoạt động lưu trong trình duyệt cho ví này. Dữ liệu đã neo trên Arc không xóa được.',
        ],
      },
    ],
  },
  {
    id: 'ask-ai',
    title: 'Hỏi AI',
    blocks: [
      {
        type: 'p',
        text: 'Mở nút Hỏi AI ở góc dưới màn hình. Trợ lý chỉ hỗ trợ các câu hỏi về OpenWarranty, chẳng hạn cách thêm thiết bị, neo sự kiện, xác minh passport hoặc sao lưu dữ liệu.',
      },
      { type: 'h3', text: 'Chọn nhà cung cấp' },
      {
        type: 'ul',
        items: [
          'Mở Cài đặt > Nhà cung cấp Ask AI để chọn Groq, Google Gemini, OpenRouter, Cloudflare Workers AI hoặc provider OpenAI-compatible tùy chỉnh đã được cấu hình. Danh sách chỉ hiện những provider mà backend đã có credentials; lựa chọn được lưu trong trình duyệt này.',
          'API key, endpoint và tên model do máy chủ quản lý. Người dùng không cần và không thể nhập API key vào giao diện Settings. Chủ dự án thêm credentials thành server secrets một lần; sau đó có thể chuyển provider từ Settings mà không cần triển khai lại function.',
          'Hạn mức free phụ thuộc từng dịch vụ và model. OpenRouter free có giới hạn theo phút/ngày; Cloudflare Workers AI có 10.000 Neurons miễn phí mỗi ngày; Gemini có free tier giới hạn theo model và khu vực. Hãy kiểm tra bảng giá hiện hành trước khi dùng lâu dài.',
          'Lưu ý quyền riêng tư: nội dung gửi tới Gemini ở free tier có thể được Google dùng để cải thiện sản phẩm. Chính sách lưu trữ và sử dụng dữ liệu khác nhau giữa các provider.',
        ],
      },
      { type: 'h3', text: 'RAG và giới hạn phạm vi' },
      {
        type: 'ul',
        items: [
          'Trước khi gọi mô hình, Ask AI tìm các đoạn liên quan trong Docs tiếng Việt/Anh của OpenWarranty bằng tìm kiếm từ khóa có trọng số (TF-IDF-style) và chỉ lấy tối đa ba đoạn phù hợp làm ngữ cảnh.',
          'Câu hỏi phải có đủ từ khóa liên quan đến chức năng hoặc hướng dẫn thực tế của DApp. Chỉ nhắc riêng các từ chung như Arc, wallet hay product không đủ để được xem là câu hỏi hợp lệ.',
          'Nếu không tìm thấy bằng chứng phù hợp, Ask AI từ chối ngay trên trình duyệt và không gửi câu hỏi tới nhà cung cấp AI. Backend cũng kiểm tra lại mức độ trùng khớp giữa câu hỏi và Docs context trước khi proxy request. Ví dụ bị chặn: thời tiết, giá Bitcoin/token, tin chính trị, farm airdrop, viết code chung hoặc các câu hỏi đời sống không liên quan.',
          'Đây là RAG dựa trên từ khóa, chưa dùng embedding/vector database. Nếu câu hỏi đúng phạm vi nhưng bị chặn, hãy diễn đạt lại bằng tên tính năng hoặc thao tác cụ thể, ví dụ "cách khôi phục backup mã hóa" hoặc "vì sao sự kiện chưa neo".',
        ],
      },
      { type: 'h3', text: 'Hai chế độ trả lời' },
      {
        type: 'ul',
        items: [
          'Không cấu hình mô hình AI: câu hỏi được xử lý trong trình duyệt bằng hướng dẫn có sẵn, tài liệu song ngữ và các phép tính trên hồ sơ cục bộ. Không có câu hỏi hay tóm tắt hồ sơ nào được gửi tới nhà cung cấp AI.',
          'Có cấu hình mô hình AI trên backend: các câu hỏi cần giải thích tài liệu có thể gửi câu hỏi, các đoạn Docs liên quan và tối đa sáu tin nhắn gần nhất tới nhà cung cấp AI để hỗ trợ câu hỏi tiếp nối. Câu trả lời có liên kết tới mục Docs được dùng làm nguồn.',
          'Các câu hỏi về số thiết bị, bảo hành, sửa chữa hoặc trạng thái neo mà ứng dụng nhận diện được sẽ được ưu tiên trả lời từ dữ liệu trong trình duyệt, không cần gửi hồ sơ lên mô hình.',
        ],
      },
      { type: 'h3', text: 'Chia sẻ dữ liệu hồ sơ với mô hình' },
      {
        type: 'ul',
        items: [
          'Tùy chọn Kèm tóm tắt hồ sơ mặc định tắt. Chỉ khi bạn bật, ứng dụng mới gửi một bản tóm tắt gồm tên thiết bị, loại thiết bị, trạng thái/ngày kết thúc bảo hành và số sự kiện, sự kiện đã neo, số lần sửa chữa.',
          'Tóm tắt không gồm serial, giá mua, nơi bán, nội dung tệp đính kèm, khóa ví hoặc mật khẩu sao lưu trong bản tóm tắt. Không nhập các bí mật này vào câu hỏi, vì nội dung bạn gõ sẽ được gửi tới nhà cung cấp AI khi dùng chế độ mô hình.',
          'OpenWarranty không lưu nội dung câu hỏi và câu trả lời ở backend. Tuy nhiên, yêu cầu được xử lý bởi nhà cung cấp AI bạn cấu hình và tuân theo chính sách dữ liệu của nhà cung cấp đó. Không nhập seed phrase, private key, mật khẩu hoặc dữ liệu nhạy cảm.',
        ],
      },
      { type: 'note', text: 'Ask AI không có quyền tự thao tác ví, gửi giao dịch hoặc tự đọc toàn bộ hồ sơ trên thiết bị. Nó chỉ sử dụng câu hỏi, ngữ cảnh Docs và phần tóm tắt bạn chủ động chia sẻ.' },
    ],
  },
  {
    id: 'trouble',
    title: 'Xử lý sự cố',
    blocks: [
      {
        type: 'table',
        head: ['Tình huống', 'Cách xử lý'],
        rows: [
          ['Không kết nối được ví', 'Cài tiện ích ví EVM trong trình duyệt rồi tải lại trang'],
          ['Báo sai mạng', 'Bấm "Chuyển sang Arc Testnet"'],
          ['Báo không đủ USDC trả gas', 'Dùng "Get test USDC" ở thanh bên rồi thử lại'],
          ['Báo sản phẩm đã được neo bởi ví khác', 'Chuyển lại ví đã neo sản phẩm đó'],
          ['Sự kiện kẹt ở "Đang chờ xác nhận"', 'Mở lại trang, ứng dụng tự kiểm tra lại giao dịch'],
          ['Xác minh báo "Không khớp"', 'Hồ sơ khác với nội dung đã neo. Kiểm tra xem dữ liệu có bị thay đổi sau khi neo'],
          ['Mất hồ sơ sau khi đổi máy', 'Dữ liệu cục bộ không tự đồng bộ giữa các máy. Hãy dùng bản xuất JSON để sao lưu'],
        ],
      },
    ],
  },
  {
    id: 'tech',
    title: 'Thông tin kỹ thuật',
    blocks: [
      { type: 'contract' },
      {
        type: 'ul',
        items: [
          'Gas trả bằng USDC. Faucet thử nghiệm: https://faucet.circle.com',
          'Contract lưu cho mỗi sự kiện: mã sản phẩm, mã sự kiện, dấu vân tay, mã sự kiện trước, số thứ tự, loại sự kiện, thời điểm và địa chỉ ví neo.',
          'Các loại sự kiện: đăng ký sản phẩm, ghi nhận mua hàng, tạo bảo hành, cập nhật bảo hành, ghi nhận sửa chữa, thêm tài liệu, chỉnh sửa bản ghi, lưu trữ sản phẩm.',
        ],
      },
    ],
  },
]
