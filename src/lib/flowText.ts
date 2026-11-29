import type { FlowType } from './flowDef'

export interface NodeText {
  label: string
  sub: string
  tag?: string
  desc: string
}

export interface FlowText {
  lanes: Record<string, string>
  nodes: Record<string, NodeText>
  edges: Record<string, string>
  legend: Record<FlowType, string>
  ui: { legend: string; noLog: string; stepType: string; selectHint: string; liveHint: string }
}

const en: FlowText = {
  lanes: {
    setup: 'Set up',
    record: 'Record the product',
    anchor: 'Anchor on Arc',
    exception: 'Exceptions and recovery',
    verify: 'Verify',
    share: 'Share a passport',
    data: 'Your data',
  },
  nodes: {
    user: { label: 'You', sub: 'device owner', desc: 'The person who manages the device records.' },
    connect: { label: 'Connect wallet', sub: 'Google or EVM wallet', desc: 'Sign in with Google (a wallet is created for you, gas sponsored) or connect an EVM wallet. Either address becomes the record controller.' },
    network: { label: 'Check network', sub: 'Arc Testnet 5042002', tag: 'switch if wrong', desc: 'Must be Arc Testnet. If the wallet is on another network you are asked to switch.' },
    dashboard: { label: 'Dashboard', sub: 'products + alerts', desc: 'Products, warranty status and alerts. Sample products can be loaded to try the app.' },
    reminder: { label: 'Reminders', sub: 'days before expiry', desc: 'Choose how many days before expiry an alert appears. Alerts show inside the app only.' },
    register: { label: 'Register product', sub: 'name, brand, model', desc: 'Creates the product record and its first lifecycle event.' },
    purchase: { label: 'Purchase + warranty', sub: 'dates, receipt hash', desc: 'Purchase date, receipt fingerprint and warranty dates. An update adds a new event.' },
    repair: { label: 'Repairs + documents', sub: 'history, SHA-256', desc: 'Repair history and document fingerprints. Files never leave your device.' },
    event: { label: 'Local lifecycle event', sub: 'append-only', tag: 'salted fingerprint', desc: 'Every action becomes an event with a salted fingerprint. Status: not anchored yet.' },
    correct: { label: 'Corrections + archive', sub: 'never overwrites', desc: 'Fix a detail or archive a product. History is never overwritten, a new event points to the old one.' },
    sign: { label: 'Sign transaction', sub: 'simulate, then wallet', desc: 'The registry call is simulated first, then your wallet signs and sends it.' },
    receipt: { label: 'Wait for receipt', sub: 'transaction mined', desc: 'The app waits for the transaction receipt. No fake progress bar.' },
    log: { label: 'Check registry log', sub: 'exact event + hash', desc: 'The registry log must name this exact event and fingerprint.' },
    confirmed: { label: 'Confirmed on Arc', sub: 'only after log matches', desc: 'Receipt succeeded and the log matches. Only now the status becomes Confirmed.' },
    cancelled: { label: 'Cancelled', sub: 'signature rejected', desc: 'You rejected the signature. Nothing was sent and the event stays as it was.' },
    retry: { label: 'Retry', sub: 'fix, then re-anchor', desc: 'Add gas or switch wallet or network, then anchor again.' },
    failed: { label: 'Failed', sub: 'revert or no log', desc: 'The transaction reverted, no matching log was found, or gas was missing.' },
    recompute: { label: 'Recompute fingerprint', sub: 'fields + private salts', desc: 'Rebuilt from the record fields and their private salts.' },
    read: { label: 'Read from Arc', sub: 'getEvent', tag: 'no wallet needed', desc: 'Reads the stored entry for the event from the registry.' },
    result: { label: 'Result', sub: 'match / mismatch / not anchored', desc: 'Match: fingerprints equal. Mismatch: differs from what was anchored. Not anchored: Arc has no entry yet.' },
    fields: { label: 'Choose fields', sub: 'hide the sensitive', desc: 'Pick what viewers may see. Hidden fields stay private.' },
    link: { label: 'Create short link', sub: 'encrypted, key after #', tag: 'read-only', desc: 'The passport is encrypted in your browser. Only ciphertext is stored; the key stays in the link after #.' },
    viewer: { label: 'Viewer checks', sub: 'essentials + Details', desc: 'The viewer sees the essential fields, opens Details for the rest and checks every event against Arc with no wallet.' },
    export: { label: 'Export data', sub: 'JSON backup', desc: 'Download a JSON copy of your records.' },
    reset: { label: 'Reset demo data', sub: 'local records only', desc: 'Deletes local records and activity for this wallet. Entries already on Arc stay.' },
  },
  edges: {
    'network-dashboard': 'on Arc',
    'dashboard-reminder': 'alerts',
    'dashboard-register': 'add product',
    'repair-event': 'append',
    'correct-event': 'new event',
    'event-sign': 'anchor',
    'log-confirmed': 'matches',
    'sign-cancelled': 'rejected',
    'log-failed': 'revert / no log',
    'retry-sign': 'retry',
    'confirmed-recompute': 'verify',
    'result-fields': 'share',
    'link-viewer': 'open link',
  },
  legend: { ui: 'Screen', logic: 'App logic', policy: 'Gate / exception', action: 'Arc action', context: 'Local data', external: 'Person' },
  ui: {
    legend: 'Legend',
    noLog: 'This step happens inside the app and is not logged on its own.',
    stepType: 'Step type',
    selectHint: 'Select a step to read what it does and filter the timeline.',
      liveHint: 'Live plays the process step by step. Still shows every step at once. Use Dark or Light to change the diagram theme.',
  },
}

const vi: FlowText = {
  lanes: {
    setup: 'Thiết lập',
    record: 'Ghi nhận sản phẩm',
    anchor: 'Neo lên Arc',
    exception: 'Ngoại lệ và phục hồi',
    verify: 'Xác minh',
    share: 'Chia sẻ passport',
    data: 'Dữ liệu của bạn',
  },
  nodes: {
    user: { label: 'Bạn', sub: 'chủ thiết bị', desc: 'Người quản lý hồ sơ thiết bị.' },
    connect: { label: 'Kết nối ví', sub: 'ví Google hoặc EVM', desc: 'Đăng nhập Google (ví được tạo cho bạn, phí được tài trợ) hoặc kết nối ví EVM. Địa chỉ nào cũng trở thành người kiểm soát hồ sơ.' },
    network: { label: 'Kiểm tra mạng', sub: 'Arc Testnet 5042002', tag: 'chuyển nếu sai', desc: 'Phải là Arc Testnet. Nếu ví ở mạng khác, bạn được yêu cầu chuyển mạng.' },
    dashboard: { label: 'Bảng điều khiển', sub: 'sản phẩm + cảnh báo', desc: 'Sản phẩm, trạng thái bảo hành và cảnh báo. Có thể tải sản phẩm mẫu để thử.' },
    reminder: { label: 'Nhắc hạn', sub: 'trước khi hết hạn', desc: 'Chọn cảnh báo xuất hiện trước khi hết hạn bao nhiêu ngày. Cảnh báo chỉ hiện trong ứng dụng.' },
    register: { label: 'Đăng ký sản phẩm', sub: 'tên, hãng, model', desc: 'Tạo hồ sơ sản phẩm và sự kiện vòng đời đầu tiên.' },
    purchase: { label: 'Mua hàng + bảo hành', sub: 'ngày, mã băm hóa đơn', desc: 'Ngày mua, dấu vân tay hóa đơn và ngày bảo hành. Cập nhật sẽ thêm sự kiện mới.' },
    repair: { label: 'Sửa chữa + tài liệu', sub: 'lịch sử, SHA-256', desc: 'Lịch sử sửa chữa và dấu vân tay tài liệu. Tệp không rời khỏi thiết bị.' },
    event: { label: 'Sự kiện vòng đời cục bộ', sub: 'chỉ thêm vào', tag: 'dấu vân tay có muối', desc: 'Mỗi thao tác thành một sự kiện có dấu vân tay có muối. Trạng thái: chưa neo.' },
    correct: { label: 'Chỉnh sửa + lưu trữ', sub: 'không ghi đè', desc: 'Sửa một thông tin hoặc lưu trữ sản phẩm. Lịch sử không bị ghi đè, sự kiện mới trỏ về sự kiện cũ.' },
    sign: { label: 'Ký giao dịch', sub: 'mô phỏng rồi ký', desc: 'Lệnh gọi registry được mô phỏng trước, sau đó ví của bạn ký và gửi.' },
    receipt: { label: 'Chờ biên nhận', sub: 'giao dịch được ghi', desc: 'Ứng dụng chờ biên nhận của giao dịch. Không có thanh tiến trình giả.' },
    log: { label: 'Kiểm tra nhật ký registry', sub: 'đúng sự kiện + mã băm', desc: 'Log của registry phải nêu đúng sự kiện và dấu vân tay này.' },
    confirmed: { label: 'Đã xác nhận trên Arc', sub: 'chỉ khi nhật ký khớp', desc: 'Biên nhận thành công và nhật ký khớp. Chỉ khi đó trạng thái mới là Đã xác nhận.' },
    cancelled: { label: 'Đã hủy', sub: 'từ chối chữ ký', desc: 'Bạn từ chối chữ ký. Không có gì được gửi và sự kiện giữ nguyên.' },
    retry: { label: 'Thử lại', sub: 'sửa rồi neo lại', desc: 'Nạp thêm gas hoặc đổi ví, đổi mạng rồi neo lại.' },
    failed: { label: 'Thất bại', sub: 'bị từ chối hoặc thiếu nhật ký', desc: 'Giao dịch bị từ chối, không thấy nhật ký khớp hoặc thiếu gas.' },
    recompute: { label: 'Tính lại dấu vân tay', sub: 'trường + muối riêng', desc: 'Dựng lại từ các trường của bản ghi và muối riêng tư.' },
    read: { label: 'Đọc từ Arc', sub: 'getEvent', tag: 'không cần ví', desc: 'Đọc mục đã lưu của sự kiện từ registry.' },
    result: { label: 'Kết quả', sub: 'khớp / không khớp / chưa neo', desc: 'Khớp: dấu vân tay bằng nhau. Không khớp: khác với nội dung đã neo. Chưa neo: Arc chưa có mục nào.' },
    fields: { label: 'Chọn trường', sub: 'ẩn trường nhạy cảm', desc: 'Chọn những gì người xem được thấy. Trường ẩn vẫn riêng tư.' },
    link: { label: 'Tạo liên kết rút gọn', sub: 'mã hóa, khóa sau #', tag: 'chỉ đọc', desc: 'Passport được mã hóa trong trình duyệt. Chỉ bản mã được lưu, khóa nằm trong liên kết sau dấu #.' },
    viewer: { label: 'Người xem kiểm tra', sub: 'cần thiết + Chi tiết', desc: 'Người xem thấy các trường cần thiết, mở Chi tiết cho phần còn lại và đối chiếu từng sự kiện với Arc, không cần ví.' },
    export: { label: 'Xuất dữ liệu', sub: 'sao lưu JSON', desc: 'Tải bản sao JSON của hồ sơ.' },
    reset: { label: 'Đặt lại dữ liệu demo', sub: 'chỉ hồ sơ cục bộ', desc: 'Xóa hồ sơ và hoạt động cục bộ của ví này. Các mục đã neo trên Arc vẫn còn.' },
  },
  edges: {
    'network-dashboard': 'đúng Arc',
    'dashboard-reminder': 'cảnh báo',
    'dashboard-register': 'thêm sản phẩm',
    'repair-event': 'thêm vào',
    'correct-event': 'thêm mới',
    'event-sign': 'neo',
    'log-confirmed': 'đã khớp',
    'sign-cancelled': 'bị từ chối',
    'log-failed': 'bị từ chối / thiếu nhật ký',
    'retry-sign': 'thử lại',
    'confirmed-recompute': 'xác minh',
    'result-fields': 'chia sẻ',
    'link-viewer': 'truy cập',
  },
  legend: { ui: 'Màn hình', logic: 'Logic ứng dụng', policy: 'Kiểm tra / ngoại lệ', action: 'Thao tác on-chain', context: 'Dữ liệu cục bộ', external: 'Con người' },
  ui: {
    legend: 'Chú giải',
    noLog: 'Bước này diễn ra bên trong ứng dụng và không tự ghi vào nhật ký.',
    stepType: 'Loại bước',
    selectHint: 'Chọn một bước để đọc mô tả và lọc dòng thời gian.',
      liveHint: 'Live chạy quy trình từng bước. Tĩnh hiển thị mọi bước cùng lúc. Dùng Tối hoặc Sáng để đổi giao diện sơ đồ.',
  },
}

export const FLOW_TEXT = { en, vi }
