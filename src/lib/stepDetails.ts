import { MESSAGES, PARTICIPANTS, SEGMENTS } from './seqDef'
import { PANELS, SCRIPT, STATES, TRANSITIONS } from './lifecycleDef'

export type Lang = 'en' | 'vi'
export type Badge = 'local' | 'wallet' | 'chain' | 'server' | 'viewer'

export interface StepDetail {
  title: string
  subtitle: string
  badge: Badge
  body: string
  /** Where to find it in the app. */
  where?: string
  code?: string
}

export const BADGE_LABEL: Record<Lang, Record<Badge, string>> = {
  en: { local: 'Local', wallet: 'Wallet', chain: 'Arc Testnet', server: 'Server', viewer: 'Viewer' },
  vi: { local: 'Cục bộ', wallet: 'Ví', chain: 'Arc Testnet', server: 'Máy chủ', viewer: 'Người xem' },
}

interface Text {
  title: string
  subtitle: string
  body: string
  where?: string
  code?: string
}

/** One entry per step of the Workflow view, in the same order as LIVE_ORDER in flowDef.ts. */
const WORKFLOW: { badge: Badge; en: Text; vi: Text }[] = [
  {
    badge: 'local',
    en: {
      title: 'Sign in',
      subtitle: 'Runs in the browser',
      body: 'You sign in with Google or connect an EVM wallet. The wallet address becomes the account that controls your records.',
      where: 'Sign-in screen: Sign in with Google, Connect an EVM wallet',
      code: "const { kind, address } = useSession()\n// kind: 'circle' (Google) | 'evm'",
    },
    vi: {
      title: 'Đăng nhập',
      subtitle: 'Chạy trong trình duyệt',
      body: 'Bạn đăng nhập bằng Google hoặc kết nối ví EVM. Địa chỉ ví trở thành tài khoản quản lý hồ sơ của bạn.',
      where: 'Màn hình đăng nhập: Đăng nhập với Google, Kết nối ví EVM',
      code: "const { kind, address } = useSession()\n// kind: 'circle' (Google) | 'evm'",
    },
  },
  {
    badge: 'wallet',
    en: {
      title: 'Check the network',
      subtitle: 'Only Arc Testnet is used',
      body: 'An EVM wallet must be on chain 5042002. If it is not, the app asks you to switch. A Google wallet always lives on Arc Testnet.',
      where: 'Network banner, button Switch to Arc Testnet',
      code: 'chainId === 5042002 // Arc Testnet',
    },
    vi: {
      title: 'Kiểm tra mạng',
      subtitle: 'Chỉ dùng Arc Testnet',
      body: 'Ví EVM phải ở chain 5042002. Nếu không, ứng dụng yêu cầu bạn chuyển mạng. Ví Google luôn nằm trên Arc Testnet.',
      where: 'Thanh cảnh báo mạng, nút Chuyển sang Arc Testnet',
      code: 'chainId === 5042002 // Arc Testnet',
    },
  },
  {
    badge: 'local',
    en: {
      title: 'Open the dashboard',
      subtitle: 'Runs in the browser',
      body: 'Your records load from this browser, kept separately for each wallet address. Nothing is fetched from a server.',
      where: 'Overview',
      code: "localStorage['openwarranty:v1:<address>']",
    },
    vi: {
      title: 'Mở bảng điều khiển',
      subtitle: 'Chạy trong trình duyệt',
      body: 'Hồ sơ được nạp từ chính trình duyệt này, tách riêng theo từng địa chỉ ví. Không có gì được tải từ máy chủ.',
      where: 'Tổng quan',
      code: "localStorage['openwarranty:v1:<địa chỉ ví>']",
    },
  },
  {
    badge: 'local',
    en: {
      title: 'Enter product data',
      subtitle: 'Runs in the browser',
      body: 'You enter the device details. Every later change goes through the same flow, so the record always has a history.',
      where: 'Buttons Add product, Update warranty, Record a repair',
      code: '{\n  name: "Canon EOS R8",\n  purchase: { date: "2026-08-16", seller, price },\n  warranty: { provider, end },\n  files: ["invoice.pdf"]   // only name and size are kept\n}',
    },
    vi: {
      title: 'Nhập dữ liệu',
      subtitle: 'Chạy trong trình duyệt',
      body: 'Người dùng nhập thông tin thiết bị. Mọi thay đổi về sau đều đi qua cùng một quy trình nên hồ sơ luôn có lịch sử.',
      where: 'Nút Thêm sản phẩm, Cập nhật bảo hành, Ghi nhận sửa chữa',
      code: '{\n  name: "Canon EOS R8",\n  purchase: { date: "2026-08-16", seller, price },\n  warranty: { provider, end },\n  files: ["hoa-don.pdf"]   // chỉ ghi tên và dung lượng\n}',
    },
  },
  {
    badge: 'local',
    en: {
      title: 'Record purchase and warranty',
      subtitle: 'Runs in the browser',
      body: 'Purchase date, seller, price and the warranty period. An attached file is only fingerprinted (SHA-256); its content is never uploaded.',
      where: 'Add product form, tab Warranty',
      code: 'documents: [{ name, size, sha256 }]',
    },
    vi: {
      title: 'Ghi mua hàng và bảo hành',
      subtitle: 'Chạy trong trình duyệt',
      body: 'Ngày mua, nơi bán, giá và thời hạn bảo hành. Tệp đính kèm chỉ được lấy dấu vân tay (SHA-256), nội dung không bao giờ được tải lên.',
      where: 'Biểu mẫu Thêm sản phẩm, tab Bảo hành',
      code: 'documents: [{ tên, dung lượng, sha256 }]',
    },
  },
  {
    badge: 'local',
    en: {
      title: 'Add repairs and documents',
      subtitle: 'Runs in the browser',
      body: 'Repair history and supporting documents. Attaching a document changes the evidence label to "Document supported". It does not become "verified".',
      where: 'Product tabs Repairs and Documents',
      code: "evidence: 'DOCUMENT_SUPPORTED' // not ISSUER_VERIFIED",
    },
    vi: {
      title: 'Thêm sửa chữa và tài liệu',
      subtitle: 'Chạy trong trình duyệt',
      body: 'Lịch sử sửa chữa và tài liệu đi kèm. Đính kèm tài liệu đổi nhãn bằng chứng thành "Có tài liệu đính kèm", không trở thành "đã xác thực".',
      where: 'Các tab Sửa chữa và Tài liệu của sản phẩm',
      code: "evidence: 'DOCUMENT_SUPPORTED' // không phải ISSUER_VERIFIED",
    },
  },
  {
    badge: 'local',
    en: {
      title: 'Create a lifecycle event',
      subtitle: 'Append-only',
      body: 'Each change creates a new event that points to the previous one. Old events are never edited. The event carries a salted fingerprint (commitment) of its fields.',
      where: 'Product tab Timeline',
      code: "{ type: 'REPAIR_RECORDED', version: 4,\n  prevEventKey: '0x…',\n  commitment: keccak256(leaf(field, value, salt)…) }",
    },
    vi: {
      title: 'Tạo sự kiện vòng đời',
      subtitle: 'Chỉ thêm vào, không ghi đè',
      body: 'Mỗi thay đổi tạo một sự kiện mới trỏ về sự kiện trước. Sự kiện cũ không bao giờ bị sửa. Sự kiện mang dấu vân tay có muối (commitment) của các trường.',
      where: 'Tab Dòng thời gian của sản phẩm',
      code: "{ type: 'REPAIR_RECORDED', version: 4,\n  prevEventKey: '0x…',\n  commitment: keccak256(lá(trường, giá trị, muối)…) }",
    },
  },
  {
    badge: 'wallet',
    en: {
      title: 'Simulate and sign',
      subtitle: 'Your wallet approves',
      body: 'The app first simulates anchorEvent to catch errors early. Then your wallet signs (an EVM wallet) or you approve with your PIN (a Google wallet, gas sponsored).',
      where: 'Button Anchor on Arc',
      code: 'registry.anchorEvent(productKey, eventKey,\n  commitment, prevEventKey, version, eventType)',
    },
    vi: {
      title: 'Mô phỏng và ký',
      subtitle: 'Ví của bạn duyệt',
      body: 'Ứng dụng mô phỏng anchorEvent trước để bắt lỗi sớm. Sau đó ví của bạn ký (ví EVM) hoặc bạn duyệt bằng mã PIN (ví Google, phí được tài trợ).',
      where: 'Nút Neo lên Arc',
      code: 'registry.anchorEvent(productKey, eventKey,\n  commitment, prevEventKey, version, eventType)',
    },
  },
  {
    badge: 'chain',
    en: {
      title: 'Wait for the receipt',
      subtitle: 'Arc Testnet',
      body: 'The transaction is sent and the app waits for its receipt. The event shows as Pending until then. It is never shown as confirmed early.',
      where: 'Status badge Pending on the event',
      code: 'const receipt = await client.waitForTransactionReceipt({ hash })',
    },
    vi: {
      title: 'Chờ biên nhận',
      subtitle: 'Arc Testnet',
      body: 'Giao dịch được gửi và ứng dụng chờ biên nhận (receipt). Trong lúc đó sự kiện hiện trạng thái Đang chờ, không bao giờ hiện đã xác nhận sớm.',
      where: 'Nhãn trạng thái Đang chờ trên sự kiện',
      code: 'const receipt = await client.waitForTransactionReceipt({ hash })',
    },
  },
  {
    badge: 'chain',
    en: {
      title: 'Check the registry log',
      subtitle: 'Arc Testnet',
      body: 'The app reads the receipt and looks for the exact EventAnchored log from the registry, with the same event key and commitment. No matching log means it failed.',
      where: 'Runs automatically after the receipt',
      code: "parseEventLogs({ abi, eventName: 'EventAnchored', logs })\n  .filter(l => l.address === registry && l.args.commitment === ev.commitment)",
    },
    vi: {
      title: 'Kiểm tra nhật ký của registry',
      subtitle: 'Arc Testnet',
      body: 'Ứng dụng đọc biên nhận và tìm đúng nhật ký EventAnchored của registry, cùng mã sự kiện và commitment. Không có nhật ký khớp nghĩa là thất bại.',
      where: 'Tự chạy sau khi có biên nhận',
      code: "parseEventLogs({ abi, eventName: 'EventAnchored', logs })\n  .filter(l => l.address === registry && l.args.commitment === ev.commitment)",
    },
  },
  {
    badge: 'chain',
    en: {
      title: 'Confirmed on Arc',
      subtitle: 'Arc Testnet',
      body: 'Only now does the event show Confirmed, with its block number and a link to the explorer. The fingerprint is public and can never be altered.',
      where: 'Status badge Confirmed, transaction link',
      code: "anchor: { status: 'CONFIRMED', txHash, blockNumber }",
    },
    vi: {
      title: 'Đã xác nhận trên Arc',
      subtitle: 'Arc Testnet',
      body: 'Chỉ đến lúc này sự kiện mới hiện Đã xác nhận, kèm số khối và liên kết tới explorer. Dấu vân tay được công khai và không thể bị thay đổi.',
      where: 'Nhãn trạng thái Đã xác nhận, liên kết giao dịch',
      code: "anchor: { status: 'CONFIRMED', txHash, blockNumber }",
    },
  },
  {
    badge: 'local',
    en: {
      title: 'Verify: recompute the fingerprint',
      subtitle: 'Runs in the browser',
      body: 'To verify, the app recomputes the commitment from the stored fields and the private salts, so it can compare with what is onchain.',
      where: 'Button Verify on an event, page Verify on Arc',
      code: 'recomputed = keccak256(...leaves)',
    },
    vi: {
      title: 'Xác minh: tính lại dấu vân tay',
      subtitle: 'Chạy trong trình duyệt',
      body: 'Để xác minh, ứng dụng tính lại commitment từ các trường đã lưu và muối riêng, rồi so sánh với dữ liệu trên chuỗi.',
      where: 'Nút Xác minh trên sự kiện, trang Xác minh Arc',
      code: 'recomputed = keccak256(...lá)',
    },
  },
  {
    badge: 'chain',
    en: {
      title: 'Read the event from Arc',
      subtitle: 'No wallet needed',
      body: 'getEvent(eventKey) is a read-only call to the registry. Anyone can do it, including a viewer who only has a share link.',
      where: 'Runs when you press Verify',
      code: 'registry.getEvent(eventKey) // { commitment, controller, anchoredAt }',
    },
    vi: {
      title: 'Đọc sự kiện từ Arc',
      subtitle: 'Không cần ví',
      body: 'getEvent(eventKey) là lệnh chỉ đọc gửi tới registry. Ai cũng làm được, kể cả người xem chỉ có liên kết chia sẻ.',
      where: 'Chạy khi bạn bấm Xác minh',
      code: 'registry.getEvent(eventKey) // { commitment, controller, anchoredAt }',
    },
  },
  {
    badge: 'chain',
    en: {
      title: 'Result: match, mismatch or not anchored',
      subtitle: 'Arc Testnet',
      body: 'Match means the data has not changed since it was anchored. Mismatch means it differs. Not anchored means the event is not onchain yet.',
      where: 'Result badge next to the event',
      code: "'MATCH' | 'MISMATCH' | 'NOT_ANCHORED'",
    },
    vi: {
      title: 'Kết quả: khớp, không khớp hoặc chưa neo',
      subtitle: 'Arc Testnet',
      body: 'Khớp nghĩa là dữ liệu không đổi kể từ lúc neo. Không khớp nghĩa là có sai khác. Chưa neo nghĩa là sự kiện chưa lên chuỗi.',
      where: 'Nhãn kết quả cạnh sự kiện',
      code: "'KHỚP' | 'KHÔNG KHỚP' | 'CHƯA NEO'",
    },
  },
  {
    badge: 'local',
    en: {
      title: 'Choose what to share',
      subtitle: 'Runs in the browser',
      body: 'You pick which fields a viewer sees. Sensitive ones such as serial suffix, seller and price start hidden. Hidden fields leave only a hash.',
      where: 'Product tab Share',
      code: 'reveal: { name, brand, warrantyEnd }  // hidden: serialSuffix, price',
    },
    vi: {
      title: 'Chọn trường để chia sẻ',
      subtitle: 'Chạy trong trình duyệt',
      body: 'Bạn chọn người xem được thấy trường nào. Trường nhạy cảm như đuôi serial, nơi bán, giá mặc định bị ẩn. Trường ẩn chỉ để lại một mã băm.',
      where: 'Tab Chia sẻ của sản phẩm',
      code: 'reveal: { name, brand, warrantyEnd }  // ẩn: serialSuffix, price',
    },
  },
  {
    badge: 'server',
    en: {
      title: 'Create a short share link',
      subtitle: 'The server only sees ciphertext',
      body: 'The passport is encrypted in your browser with AES-GCM. Only the ciphertext is uploaded. The key stays after the # in the link and never reaches the server.',
      where: 'Button Create share link',
      code: 'https://<app>/p/<id>#<key>   // key never sent',
    },
    vi: {
      title: 'Tạo liên kết chia sẻ rút gọn',
      subtitle: 'Máy chủ chỉ thấy bản mã',
      body: 'Passport được mã hóa ngay trong trình duyệt bằng AES-GCM. Chỉ bản mã được tải lên. Khóa nằm sau dấu # của liên kết và không bao giờ tới máy chủ.',
      where: 'Nút Tạo liên kết chia sẻ',
      code: 'https://<ứng dụng>/p/<mã>#<khóa>   // khóa không được gửi đi',
    },
  },
  {
    badge: 'viewer',
    en: {
      title: 'The viewer opens the link and checks it',
      subtitle: 'Read only',
      body: 'The viewer sees the essential fields right away and the rest in a Details window. They verify against Arc themselves, without a wallet.',
      where: 'Page /p/<id>, button Details',
      code: 'verify(event) // compares with registry.getEvent()',
    },
    vi: {
      title: 'Người nhận mở liên kết và tự kiểm tra',
      subtitle: 'Chỉ đọc',
      body: 'Người xem thấy ngay các trường cần thiết, phần còn lại nằm trong cửa sổ Chi tiết. Họ tự đối chiếu với Arc mà không cần ví.',
      where: 'Trang /p/<mã>, nút Chi tiết',
      code: 'verify(event) // đối chiếu với registry.getEvent()',
    },
  },
]

export const WORKFLOW_DETAIL_COUNT = WORKFLOW.length

export function workflowDetail(step: number, lang: Lang): StepDetail {
  const s = WORKFLOW[Math.min(step, WORKFLOW.length - 1)]
  return { badge: s.badge, ...s[lang] }
}

const idx = (id: string) => PARTICIPANTS.findIndex((p) => p.id === id)

export function sequenceDetail(step: number, lang: Lang): StepDetail {
  const m = MESSAGES[step]
  const from = PARTICIPANTS[idx(m.from)]
  const to = PARTICIPANTS[idx(m.to)]
  const involved = [m.from, m.to]
  const badge: Badge = involved.includes('viewer') ? 'viewer' : involved.includes('arc') ? 'chain' : involved.includes('wallet') ? 'wallet' : involved.includes('link') ? 'server' : 'local'
  return {
    badge,
    title: m.label[lang],
    subtitle: `${from.label[lang]} → ${to.label[lang]}`,
    body: `${SEGMENTS[m.segment][lang]}. ${from.label[lang]} (${from.sub[lang]}) → ${to.label[lang]} (${to.sub[lang]}).`,
  }
}

const byState = new Map(STATES.map((s) => [s.id, s]))
const byTrans = new Map(TRANSITIONS.map((t) => [t.id, t]))

export function lifecycleDetail(step: number, lang: Lang): StepDetail {
  const t = byTrans.get(SCRIPT[step])
  if (!t) return { badge: 'local', title: '', subtitle: '', body: '' }
  const panel = PANELS.find((p) => p.machine === t.machine)
  const from = byState.get(t.from)
  const to = byState.get(t.to)
  return {
    badge: t.machine === 'anchor' ? 'chain' : 'local',
    title: `${from?.label[lang]} → ${to?.label[lang]}`,
    subtitle: panel?.title[lang] ?? '',
    body: `${t.label[lang]}. ${from?.sub[lang]} → ${to?.sub[lang]}.`,
  }
}
