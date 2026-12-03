import { normalize } from './corpus'

export type Lang = 'en' | 'vi'

export interface Action {
  label: string
  /** an app route, or 'login' to open the sign-in window */
  to: string
}

interface Entry {
  id: string
  /** normalised words that point to this task (no accents) */
  words: string[]
  title: Record<Lang, string>
  steps: Record<Lang, string[]>
  action?: { to: string; label: Record<Lang, string> }
}

/** Short, accurate how-tos for the things people actually do in the app. */
export const PLAYBOOK: Entry[] = [
  {
    id: 'signin',
    words: ['dang nhap', 'sign in', 'sign-in', 'login', 'log in', 'connect wallet', 'ket noi vi', 'google'],
    title: { en: 'Sign in', vi: 'Đăng nhập' },
    steps: {
      en: ['Press Connect wallet at the top right.', 'Pick Google (no USDC needed for fees) or any EVM wallet.', 'Google sign-in opens in its own tab on the deployed app, then asks you to set a PIN.'],
      vi: ['Bấm Kết nối ví ở góc trên bên phải.', 'Chọn Google (không cần USDC trả phí) hoặc một ví EVM bất kỳ.', 'Đăng nhập Google mở trong tab riêng trên bản đã deploy, rồi yêu cầu bạn đặt mã PIN.'],
    },
    action: { to: 'login', label: { en: 'Connect wallet', vi: 'Kết nối ví' } },
  },
  {
    id: 'add',
    words: ['them san pham', 'add product', 'add device', 'add a device', 'dang ky san pham', 'register', 'first device', 'thiet bi dau tien', 'them thiet bi', 'tao san pham'],
    title: { en: 'Add a device', vi: 'Thêm thiết bị' },
    steps: {
      en: ['Open My products and press Add product.', 'Fill in the name and category. Purchase and warranty can wait.', 'Add photos and receipts if you have them. The first photo becomes the cover.', 'Press Save. The first event is created on this device.'],
      vi: ['Mở Sản phẩm của tôi và bấm Thêm sản phẩm.', 'Điền tên và loại thiết bị. Mua hàng và bảo hành có thể bổ sung sau.', 'Thêm ảnh và hóa đơn nếu có. Ảnh đầu tiên là ảnh bìa.', 'Bấm Lưu. Sự kiện đầu tiên được tạo trên thiết bị này.'],
    },
    action: { to: '/products/new', label: { en: 'Add a device', vi: 'Thêm thiết bị' } },
  },
  {
    id: 'anchor',
    words: ['neo', 'anchor'],
    title: { en: 'Anchor an event on Arc', vi: 'Neo một sự kiện lên Arc' },
    steps: {
      en: ['Open the product and go to the Timeline tab.', 'Press Anchor on Arc on an event, or Anchor pending events to do them in order.', 'Approve it in your wallet, or enter your PIN with a Google wallet.', 'The row turns Confirmed only after the registry log is read back from Arc.'],
      vi: ['Mở sản phẩm và vào tab Dòng thời gian.', 'Bấm Neo lên Arc ở một sự kiện, hoặc Neo các sự kiện đang chờ để neo lần lượt.', 'Duyệt trong ví của bạn, hoặc nhập PIN nếu dùng ví Google.', 'Dòng chỉ chuyển sang Đã xác nhận sau khi đọc lại được log của registry trên Arc.'],
    },
    action: { to: '/products', label: { en: 'Open my products', vi: 'Mở sản phẩm của tôi' } },
  },
  {
    id: 'verify',
    words: ['xac minh', 'verify', 'kiem tra su kien'],
    title: { en: 'Verify an event', vi: 'Xác minh một sự kiện' },
    steps: {
      en: ['Press Verify on Arc on an event, or open the Verify on Arc page to check them all.', 'Match: the record is unchanged since it was anchored.', 'Mismatch: the record differs from what Arc holds. Not anchored: nothing on Arc yet.'],
      vi: ['Bấm Xác minh trên Arc ở một sự kiện, hoặc mở trang Xác minh Arc để kiểm tra tất cả.', 'Khớp: hồ sơ không đổi kể từ lúc neo.', 'Không khớp: hồ sơ khác với những gì Arc đang giữ. Chưa neo: trên Arc chưa có gì.'],
    },
    action: { to: '/verify', label: { en: 'Verify on Arc', vi: 'Xác minh Arc' } },
  },
  {
    id: 'share',
    words: ['chia se', 'share', 'passport', 'gui cho nguoi mua', 'ban lai', 'resale'],
    title: { en: 'Share a passport', vi: 'Chia sẻ passport' },
    steps: {
      en: ['Open the product and go to the Share tab.', 'Choose which fields to show. Sensitive ones are hidden by default.', 'Create the link and send it. The viewer needs no wallet and can check it against Arc.', 'Optional: switch on the cover photo (anyone with the link can see it).'],
      vi: ['Mở sản phẩm và vào tab Chia sẻ.', 'Chọn các trường muốn hiện. Trường nhạy cảm mặc định bị ẩn.', 'Tạo liên kết và gửi đi. Người xem không cần ví và tự đối chiếu với Arc.', 'Tùy chọn: bật ảnh bìa (ai có liên kết đều thấy ảnh).'],
    },
    action: { to: '/passports', label: { en: 'Shared passports', vi: 'Passport chia sẻ' } },
  },
  {
    id: 'check',
    words: ['kiem tra passport', 'check passport', 'check a passport', 'paste link', 'dan lien ket', 'mo lien ket', 'open link', 'nhan duoc lien ket'],
    title: { en: 'Check a passport you received', vi: 'Kiểm tra passport bạn nhận được' },
    steps: {
      en: ['Open Shared passports (or the home page before signing in) and paste the link.', 'The record opens with the fields the owner chose to show.', 'Each event is checked against Arc and marked Match, Mismatch or Not anchored.'],
      vi: ['Mở Passport chia sẻ (hoặc trang chủ khi chưa đăng nhập) và dán liên kết.', 'Hồ sơ mở ra với các trường chủ sở hữu chọn hiện.', 'Mỗi sự kiện được đối chiếu với Arc và đánh dấu Khớp, Không khớp hoặc Chưa neo.'],
    },
    action: { to: '/passports', label: { en: 'Shared passports', vi: 'Passport chia sẻ' } },
  },
  {
    id: 'backup',
    words: ['sao luu', 'backup', 'back up', 'khoi phuc', 'restore', 'doi may', 'new device', 'mat du lieu'],
    title: { en: 'Back up and restore', vi: 'Sao lưu và khôi phục' },
    steps: {
      en: ['Open Settings, Encrypted backup, and choose a passphrase of at least 12 characters. If you lose it nobody can recover the backup.', 'Switch on automatic backup. Photos sync too once the backup is unlocked.', 'On a new device sign in with the same wallet, unlock and press Restore.'],
      vi: ['Mở Cài đặt, Sao lưu mã hóa, và đặt mật khẩu từ 12 ký tự. Mất mật khẩu thì không ai khôi phục được bản sao lưu.', 'Bật tự động sao lưu. Ảnh cũng đồng bộ khi bản sao lưu đã mở khóa.', 'Trên thiết bị mới, đăng nhập cùng ví, mở khóa rồi bấm Khôi phục.'],
    },
    action: { to: '/settings', label: { en: 'Open Settings', vi: 'Mở Cài đặt' } },
  },
  {
    id: 'photo',
    words: ['anh ', 'hinh anh', 'photo', 'picture', 'image', 'upload'],
    title: { en: 'Add photos', vi: 'Thêm ảnh' },
    steps: {
      en: ['Add photos when you create a device, or in the Documents tab later.', 'The first photo is the cover shown in lists and on the product page.', 'Photos stay on this device until you unlock the encrypted backup, then they sync.'],
      vi: ['Thêm ảnh khi tạo thiết bị, hoặc sau đó ở tab Tài liệu.', 'Ảnh đầu tiên là ảnh bìa hiện trong danh sách và trang sản phẩm.', 'Ảnh nằm trên thiết bị này cho đến khi bạn mở khóa sao lưu mã hóa, rồi mới đồng bộ.'],
    },
    action: { to: '/products', label: { en: 'Open my products', vi: 'Mở sản phẩm của tôi' } },
  },
  {
    id: 'reminder',
    words: ['nhac', 'reminder', 'remind', 'canh bao'],
    title: { en: 'Warranty reminders', vi: 'Nhắc hạn bảo hành' },
    steps: {
      en: ['Open the product, then the Overview tab, then Reminders.', 'Choose how many days before expiry you want to be warned.', 'Alerts show in the bell and in the Warranty calendar.'],
      vi: ['Mở sản phẩm, vào tab Tổng quan rồi mục Nhắc hạn.', 'Chọn nhắc trước hạn bao nhiêu ngày.', 'Cảnh báo hiện ở biểu tượng chuông và trong Lịch bảo hành.'],
    },
    action: { to: '/warranties', label: { en: 'Warranty calendar', vi: 'Lịch bảo hành' } },
  },
  {
    id: 'repair',
    words: ['sua chua', 'repair'],
    title: { en: 'Record a repair', vi: 'Ghi một lần sửa chữa' },
    steps: {
      en: ['Open the product and go to the Repairs tab.', 'Press Add repair, then enter the date, provider, issue and result. Attach the invoice if you have it.', 'Each repair creates an event you can anchor.'],
      vi: ['Mở sản phẩm và vào tab Sửa chữa.', 'Bấm Thêm sửa chữa, rồi nhập ngày, nơi sửa, sự cố và kết quả. Đính kèm hóa đơn nếu có.', 'Mỗi lần sửa tạo một sự kiện bạn có thể neo.'],
    },
    action: { to: '/repairs', label: { en: 'Repair history', vi: 'Lịch sử sửa chữa' } },
  },
  {
    id: 'correct',
    words: ['sua thong tin', 'chinh sua', 'correct', 'nhap sai', 'edit', 'thay doi thong tin'],
    title: { en: 'Correct a record', vi: 'Sửa một thông tin' },
    steps: {
      en: ['Open the product, Overview tab, Correct a detail.', 'Pick the field, enter the new value and the reason.', 'This adds a new event. The old one is never overwritten, which is what keeps the history trustworthy.'],
      vi: ['Mở sản phẩm, tab Tổng quan, mục Chỉnh sửa thông tin.', 'Chọn trường, nhập giá trị mới và lý do.', 'Việc này thêm một sự kiện mới. Sự kiện cũ không bao giờ bị ghi đè, nhờ vậy lịch sử mới đáng tin.'],
    },
    action: { to: '/products', label: { en: 'Open my products', vi: 'Mở sản phẩm của tôi' } },
  },
  {
    id: 'fees',
    words: ['phi', 'gas', 'usdc', 'faucet', 'het tien', 'insufficient', 'tra phi'],
    title: { en: 'Network fees', vi: 'Phí mạng' },
    steps: {
      en: ['An EVM wallet pays the fee in test USDC on Arc Testnet. Get some from the Circle faucet at faucet.circle.com.', 'A Google wallet does not need USDC: the fee is sponsored.'],
      vi: ['Ví EVM trả phí bằng USDC testnet trên Arc Testnet. Lấy tại faucet của Circle: faucet.circle.com.', 'Ví Google không cần USDC: phí được tài trợ.'],
    },
  },
  {
    id: 'language',
    words: ['doi ngon ngu', 'ngon ngu', 'change language', 'switch language', 'language', 'tieng anh', 'tieng viet', 'english', 'vietnamese'],
    title: { en: 'Change the language', vi: 'Đổi ngôn ngữ' },
    steps: {
      en: ['Use the VI | EN switch in the top bar.', 'Everything changes at once, including this assistant and the docs. The choice is remembered in this browser.'],
      vi: ['Dùng nút VI | EN ở thanh trên cùng.', 'Mọi thứ đổi cùng lúc, kể cả trợ lý này và tài liệu. Lựa chọn được nhớ trong trình duyệt này.'],
    },
  },
  {
    id: 'archive',
    words: ['xoa san pham', 'xoa mot san pham', 'xoa 1 san pham', 'xoa thiet bi', 'xoa mot thiet bi', 'bo san pham', 'go san pham', 'xoa ho so', 'delete a product', 'delete a device', 'remove a product', 'remove a device', 'delete product', 'delete device', 'remove product', 'remove device', 'archive', 'luu tru', 'an san pham'],
    title: { en: 'Remove a product', vi: 'Bỏ một sản phẩm' },
    steps: {
      en: ['There is no delete button: a record that was anchored is kept so its history stays checkable.', 'Open the product, Overview tab, and press Archive. It adds an archive event and hides the product from your lists.', 'To wipe every record on this device, use Reset demo data in Settings.'],
      vi: ['Không có nút xóa: hồ sơ đã neo được giữ lại để lịch sử vẫn kiểm tra được.', 'Mở sản phẩm, tab Tổng quan, bấm Lưu trữ. Việc này thêm một sự kiện lưu trữ và ẩn sản phẩm khỏi danh sách.', 'Muốn xóa mọi hồ sơ trên thiết bị này, dùng Đặt lại dữ liệu demo trong Cài đặt.'],
    },
    action: { to: '/products', label: { en: 'Open my products', vi: 'Mở sản phẩm của tôi' } },
  },
  {
    id: 'export',
    words: ['xuat du lieu', 'export', 'tai ve', 'download data', 'csv', 'json'],
    title: { en: 'Export your data', vi: 'Xuất dữ liệu' },
    steps: {
      en: ['Open Settings and press Export data (JSON). Photos are not included in the file.', 'The Analysis page also exports its tables as CSV.'],
      vi: ['Mở Cài đặt và bấm Xuất dữ liệu (JSON). Ảnh không nằm trong tệp này.', 'Trang Phân tích cũng xuất các bảng ra CSV.'],
    },
    action: { to: '/settings', label: { en: 'Open Settings', vi: 'Mở Cài đặt' } },
  },
]

export interface HowTo {
  title: string
  steps: string[]
  actions: Action[]
}

/** The how-to that best matches the question, or null. */
export function findHowTo(question: string, lang: Lang): HowTo | null {
  const q = normalize(question)
  const tokens = q.split(/\s+/).filter(Boolean)
  const hit = (w: string): boolean => {
    const word = w.trim()
    if (word.includes(' ')) return q.includes(word)
    return word.length <= 3 ? tokens.includes(word) : tokens.some((t) => t.startsWith(word))
  }
  let best: { e: Entry; score: number } | null = null
  for (const e of PLAYBOOK) {
    // the longest matching phrase wins
    const score = e.words.reduce((m, w) => (hit(w) ? Math.max(m, w.trim().length) : m), 0)
    if (score > 0 && (!best || score > best.score)) best = { e, score }
  }
  if (!best) return null
  const { e } = best
  return { title: e.title[lang], steps: e.steps[lang], actions: e.action ? [{ to: e.action.to, label: e.action.label[lang] }] : [] }
}
