import { normalize } from './corpus'
import type { Action, Lang } from './playbook'

interface Entry {
  id: string
  /** tested against the accent-free, lower-case question */
  re: RegExp
  en: string
  vi: string
  action?: { to: string; en: string; vi: string }
}

/**
 * Plain answers to the questions people actually ask about how the app works. They are checked into the code so
 * they are always right, instantly available and never leave the device. The same facts go to the model as context.
 */
const FAQ: Entry[] = [
  {
    id: 'greeting',
    re: /^(hello|hi|hey|xin chao|chao|alo|yo)\b|ban la ai|who are you|what can you (do|help)|ban (lam|giup) duoc gi|giup duoc gi|co the lam gi/,
    en: 'I am the OpenWarranty assistant. I can tell you what to do next, which warranties are about to end, which events are not anchored yet, why an anchor failed, how many anchors are on Arc, and how to add a device, anchor, verify, share a passport or back up.',
    vi: 'Tôi là trợ lý của OpenWarranty. Tôi cho bạn biết nên làm gì tiếp theo, bảo hành nào sắp hết, sự kiện nào chưa neo, vì sao một lần neo thất bại, có bao nhiêu lần neo trên Arc, và cách thêm thiết bị, neo, xác minh, chia sẻ passport hay sao lưu.',
  },
  {
    id: 'what-is-app',
    re: /(openwarranty|dapp|ung dung|app) (nay )?la gi|what is (openwarranty|this (app|dapp))|what does (this|the) (app|dapp) do/,
    en: 'OpenWarranty keeps the receipts, warranty dates and repairs of your devices in one place. Each important event can be anchored on Arc Testnet as a salted fingerprint, so a buyer can check later that the history was not changed.',
    vi: 'OpenWarranty gom hóa đơn, ngày bảo hành và lịch sử sửa chữa của thiết bị vào một chỗ. Mỗi sự kiện quan trọng có thể được neo lên Arc Testnet dưới dạng dấu vân tay có muối, để người mua tự kiểm tra lịch sử không bị sửa về sau.',
  },
  {
    id: 'anchor-what',
    re: /neo (la gi|nghia la|co nghia)|y nghia cua neo|anchor(ing)? (is|means)|what (is|does) (an? )?anchor|what is anchoring|what does anchoring (do|mean)|anchoring (is )?for/,
    en: 'Anchoring publishes a salted fingerprint of an event on Arc Testnet, together with the time and the wallet that manages the record. It proves the record existed in that form at that time and was not changed after. Names, serials, receipts and prices never go on chain.',
    vi: 'Neo là đưa dấu vân tay có muối của một sự kiện lên Arc Testnet, kèm thời điểm và ví đang quản lý hồ sơ. Nó chứng minh hồ sơ tồn tại đúng như vậy vào lúc đó và không bị sửa về sau. Tên, serial, hóa đơn và giá không bao giờ lên chuỗi.',
    action: { to: '/docs', en: 'Read the docs', vi: 'Đọc tài liệu' },
  },
  {
    id: 'passport-vs-receipt',
    re: /passport.*(khac|so voi|vs|giong).*(hoa don|phieu|receipt|invoice)|(hoa don|receipt|invoice).*(khac|so voi|vs).*passport|difference between.*(passport|receipt|invoice)|passport (vs|versus|or) (receipt|invoice)/,
    en: 'A receipt or invoice is a document from the seller. A passport is a shareable view of the device\'s whole history: purchase, warranty, repairs and documents. It can point to receipts by their hash, and each event in it can be checked on Arc.',
    vi: 'Hóa đơn là chứng từ do người bán cấp. Passport là một bản xem có thể chia sẻ của toàn bộ lịch sử thiết bị: mua hàng, bảo hành, sửa chữa và tài liệu. Nó có thể trỏ tới hóa đơn bằng mã băm, và từng sự kiện trong đó được kiểm tra trên Arc.',
  },
  {
    id: 'fingerprint',
    re: /dau van tay (la gi|nghia)|fingerprint (is|means)|what is (a |the )?(fingerprint|commitment|hash)|commitment (la gi|is)|ma bam la gi/,
    en: 'A fingerprint is a hash of the event\'s fields mixed with a private random salt. Anyone can check it against Arc, but nobody can guess the contents from it. Only the fields you choose to reveal in a passport are shown.',
    vi: 'Dấu vân tay là mã băm của các trường trong sự kiện trộn với một muối ngẫu nhiên riêng. Ai cũng đối chiếu được với Arc, nhưng không ai đoán được nội dung từ đó. Chỉ những trường bạn chọn hiện trong passport mới được hiển thị.',
  },
  {
    id: 'passport-what',
    re: /passport (la gi|nghia)|what is (a |the )?passport|passport (is|means)/,
    en: 'A passport is a read-only link to a product\'s history. You choose which fields it shows, the viewer needs no wallet, and each event in it is checked against Arc.',
    vi: 'Passport là một liên kết chỉ đọc tới lịch sử của sản phẩm. Bạn chọn trường nào được hiện, người xem không cần ví, và mỗi sự kiện trong đó được đối chiếu với Arc.',
    action: { to: '/passports', en: 'Shared passports', vi: 'Passport chia sẻ' },
  },
  {
    id: 'controller',
    re: /who controls|ai (kiem soat|quan ly|so huu)|controller|nguoi kiem soat|chu so huu|ownership|quyen so huu|who owns/,
    en: 'The wallet that anchors a product first becomes its controller, and only that wallet can add later events to it. This shows who manages the record, not who legally owns the device. Moving a record to another wallet is not supported in this version.',
    vi: 'Ví neo sản phẩm đầu tiên trở thành ví kiểm soát, và chỉ ví đó thêm được các sự kiện sau. Điều này cho biết ai quản lý hồ sơ, không phải ai sở hữu thiết bị về mặt pháp lý. Phiên bản này chưa hỗ trợ chuyển hồ sơ sang ví khác.',
  },
  {
    id: 'fees',
    re: /can gi de neo|can (nhung )?gi (de )?neo|what do i need (to|for)|need (to )?anchor|neo (mat|ton|het) (phi|tien)|phi neo|tra phi|anchor.*(cost|fee|gas|usdc|free)|(cost|fee|fees|gas).*(anchor|transaction)|how much.*anchor|mat bao nhieu|\bgas\b/,
    en: 'You need to be signed in and on Arc Testnet. An EVM wallet pays the network fee in test USDC, about 0.006 USDC per anchor (get test USDC at faucet.circle.com). A Google wallet pays nothing: the fee is sponsored and you approve with your PIN.',
    vi: 'Bạn cần đăng nhập và ở mạng Arc Testnet. Ví EVM trả phí mạng bằng USDC testnet, khoảng 0,006 USDC mỗi lần neo (lấy USDC testnet tại faucet.circle.com). Ví Google không mất phí: phí được tài trợ và bạn duyệt bằng mã PIN.',
  },
  {
    id: 'signature',
    re: /(tai sao|vi sao).*(chu ky|ky|duyet|xac nhan).*(vi|neo)|(chu ky|ky) vi|why.*(sign|signature|approve|confirm).*(wallet|anchor)|why does anchoring need|why.*wallet.*(sign|approve)/,
    en: 'Anchoring is a blockchain transaction. Your wallet signs it to prove you control the product, so nobody else can add events to it. With a Google wallet you approve with your PIN instead.',
    vi: 'Neo là một giao dịch blockchain. Ví của bạn ký để chứng minh bạn kiểm soát sản phẩm, nên không ai khác thêm được sự kiện vào đó. Với ví Google, bạn duyệt bằng mã PIN.',
  },
  {
    id: 'edit-after',
    re: /(sua|chinh sua|thay doi|xoa).*(sau khi neo|da neo|neo roi)|neo roi.*(sua|thay doi|xoa)|(edit|change|delete|modify|update).*(after|once).*anchor|anchored.*(edit|change|delete|modify)|can i (edit|change|delete).*anchored/,
    en: 'An anchored event cannot be edited or deleted. To change something, use Correct a detail in the Overview tab of the product: it adds a new event that points to the old one. The old fingerprint stays on Arc, so verifying the old event still shows Match and the history shows what was corrected.',
    vi: 'Sự kiện đã neo không sửa hay xóa được. Muốn đổi thông tin, dùng mục Chỉnh sửa thông tin ở tab Tổng quan của sản phẩm: nó thêm một sự kiện mới trỏ tới sự kiện cũ. Dấu vân tay cũ vẫn nằm trên Arc, nên xác minh sự kiện cũ vẫn Khớp và lịch sử cho thấy đã sửa gì.',
  },
  {
    id: 'verify-results',
    re: /(match|khop|mismatch|khong khop|not anchored|chua neo).*(la gi|nghia|mean|means)|what does (match|mismatch|not anchored)|ket qua xac minh|verify result/,
    en: 'Match: the record is unchanged since it was anchored. Mismatch: the record differs from what Arc holds, so it was changed or is not the same event. Not anchored: Arc has nothing for this event yet.',
    vi: 'Khớp: hồ sơ không đổi kể từ lúc neo. Không khớp: hồ sơ khác với những gì Arc đang giữ, tức đã bị đổi hoặc không phải cùng sự kiện. Chưa neo: Arc chưa có gì cho sự kiện này.',
    action: { to: '/verify', en: 'Verify on Arc', vi: 'Xác minh Arc' },
  },
  {
    id: 'where-data',
    re: /luu (o|tai) dau|(du lieu|ho so).*(o dau|luu o|luu tai)|where.*(data|records|stored|saved|kept)|data.*(stored|kept|saved) where|is my data (safe|private)/,
    en: 'Your records live in this browser. With the encrypted backup on, an encrypted copy is also kept for you; the server cannot read it. On Arc only fingerprints, times and the managing wallet are public. Names, serials and prices are never sent.',
    vi: 'Hồ sơ nằm trong trình duyệt này. Khi bật sao lưu mã hóa, một bản mã hóa cũng được giữ cho bạn và máy chủ không đọc được. Trên Arc chỉ có dấu vân tay, thời điểm và ví quản lý là công khai. Tên, serial và giá không bao giờ được gửi đi.',
    action: { to: '/settings', en: 'Open Settings', vi: 'Mở Cài đặt' },
  },
  {
    id: 'who-sees',
    re: /ai (xem|thay|doc) (duoc)?|nguoi mua.*(thay|xem)|who can (see|view|read)|can (the )?(buyer|viewer|others?|anyone).*(see|view|read)|serial/,
    en: 'Only people you send a passport link to, and only the fields you chose. Serial number, price and seller are hidden by default. The buyer needs no wallet and can check each event against Arc.',
    vi: 'Chỉ những người bạn gửi liên kết passport, và chỉ thấy các trường bạn chọn. Serial, giá và nơi bán mặc định bị ẩn. Người mua không cần ví và tự đối chiếu từng sự kiện với Arc.',
  },
  {
    id: 'receipt-upload',
    re: /hoa don.*(tai len|upload|luu|gui)|(tai len|upload).*(hoa don|anh)|(receipt|invoice|photo|image|picture)s?.*(upload|uploaded|stored|saved|kept|sent|server)|(upload|store).*(receipt|invoice|photo)/,
    en: 'Receipts are not uploaded as files. The record keeps the file\'s name, size and SHA-256 hash. An image or device photo stays on this device, and only if you unlock the encrypted backup does it sync, encrypted, to your own storage.',
    vi: 'Hóa đơn không được tải lên dưới dạng tệp. Hồ sơ chỉ giữ tên, dung lượng và mã băm SHA-256 của tệp. Ảnh hóa đơn hay ảnh thiết bị nằm trên thiết bị này, và chỉ khi bạn mở khóa sao lưu mã hóa mới đồng bộ, ở dạng đã mã hóa, vào kho của riêng bạn.',
  },
  {
    id: 'lose-passphrase',
    re: /mat (mat khau|passphrase)|quen (mat khau|passphrase)|lose.*(passphrase|password)|forgot.*(passphrase|password)|lost.*(passphrase|password)/,
    en: 'Nobody can recover a lost backup passphrase, including us. You lose the encrypted backup and its synced photos, but records still on this device and everything on Arc remain. You can create a new backup with a new passphrase.',
    vi: 'Không ai khôi phục được mật khẩu sao lưu đã mất, kể cả chúng tôi. Bạn mất bản sao lưu mã hóa và ảnh đã đồng bộ, nhưng hồ sơ còn trên thiết bị này và mọi thứ trên Arc vẫn còn. Bạn có thể tạo bản sao lưu mới với mật khẩu mới.',
    action: { to: '/settings', en: 'Open Settings', vi: 'Mở Cài đặt' },
  },
  {
    id: 'lose-device',
    re: /doi may|may moi|xoa (du lieu )?trinh duyet|mat du lieu|(clear|cleared|lost|lose|new).*(browser|device|phone|laptop|data)|switch (device|phone|browser)/,
    en: 'Records live in the browser. Without a backup, clearing the browser data or switching device loses them; the fingerprints on Arc stay but cannot rebuild the content. With the encrypted backup you sign in with the same wallet, unlock and press Restore.',
    vi: 'Hồ sơ nằm trong trình duyệt. Không có sao lưu thì xóa dữ liệu trình duyệt hoặc đổi máy sẽ mất; dấu vân tay trên Arc vẫn còn nhưng không dựng lại được nội dung. Có sao lưu mã hóa thì đăng nhập cùng ví, mở khóa rồi bấm Khôi phục.',
    action: { to: '/settings', en: 'Open Settings', vi: 'Mở Cài đặt' },
  },
  {
    id: 'resale',
    re: /ban lai|ban (thiet bi|may|dien thoai)|chuyen (quyen|nhuong)|resale|resell|sell(ing)?\b|transfer (the )?(record|ownership|product)/,
    en: 'Create a passport link in the product\'s Share tab and send it to the buyer, who can verify the history against Arc. Transferring the record to the buyer\'s wallet is not supported in this version.',
    vi: 'Tạo liên kết passport ở tab Chia sẻ của sản phẩm và gửi cho người mua, họ tự xác minh lịch sử với Arc. Phiên bản này chưa hỗ trợ chuyển hồ sơ sang ví của người mua.',
    action: { to: '/passports', en: 'Shared passports', vi: 'Passport chia sẻ' },
  },
  {
    id: 'google-vs-evm',
    re: /google.*(khac|so voi|vs|difference|versus)|(khac|difference|compare).*(google|evm)|(vi|wallet) google|google wallet|google (login|dang nhap).*(la gi|work)/,
    en: 'A Google wallet is created for you with your Google account and a PIN, and its fees are sponsored. An EVM wallet is one you already own (MetaMask and others) and you pay the fee in test USDC. They have different addresses, so each has its own records.',
    vi: 'Ví Google được tạo cho bạn từ tài khoản Google và mã PIN, phí được tài trợ. Ví EVM là ví bạn đã có (MetaMask và các ví khác) và bạn trả phí bằng USDC testnet. Hai loại có địa chỉ khác nhau nên mỗi bên có hồ sơ riêng.',
  },
  {
    id: 'mobile',
    re: /(phone|mobile|dien thoai|may tinh bang|tablet|ios|android|iphone).*(app|dung|use|chay|work|open|mo)|(use|dung|chay|open|mo).*(phone|mobile|dien thoai|tablet)|responsive/,
    en: 'Yes. The app works in a phone browser. Sign in with Google (it opens in its own tab), open the app inside your wallet\'s browser (MetaMask, Coinbase Wallet), or connect a mobile wallet by QR code with WalletConnect.',
    vi: 'Có. Ứng dụng chạy trong trình duyệt điện thoại. Đăng nhập bằng Google (mở trong tab riêng), mở ứng dụng trong trình duyệt của ví (MetaMask, Coinbase Wallet), hoặc kết nối ví điện thoại bằng mã QR với WalletConnect.',
  },
  {
    id: 'network-info',
    re: /chain ?id|rpc|explorer|network (id|details|name|settings)|add (arc|the network|network)|them mang|thong tin mang|mang arc|arc testnet (la|details|info)/,
    en: 'Arc Testnet: chain ID 5042002, RPC https://rpc.testnet.arc.io, explorer https://explorer.testnet.arc.io, currency USDC (the native token, used for fees). The app asks your wallet to add and switch to it automatically.',
    vi: 'Arc Testnet: chain ID 5042002, RPC https://rpc.testnet.arc.io, explorer https://explorer.testnet.arc.io, tiền tệ USDC (token gốc, dùng để trả phí). Ứng dụng tự yêu cầu ví thêm và chuyển sang mạng này.',
  },
  {
    id: 'testnet',
    re: /testnet.*(la gi|nghia|mean|real|that)|tien that|real money|mainnet|co mat tien|is it real/,
    en: 'Everything runs on Arc Testnet with test USDC, so no real money is involved. The app does not use mainnet.',
    vi: 'Mọi thứ chạy trên Arc Testnet với USDC thử nghiệm, nên không có tiền thật. Ứng dụng không dùng mainnet.',
  },
]

export interface FaqAnswer {
  id: string
  text: string
  actions: Action[]
}

/** The matching answer, or null. Questions about the user's own numbers are left to the records engine. */
export function findFaq(question: string, lang: Lang): FaqAnswer | null {
  const q = normalize(question)
  for (const e of FAQ) {
    if (e.re.test(q)) return { id: e.id, text: e[lang], actions: e.action ? [{ to: e.action.to, label: e.action[lang] }] : [] }
  }
  return null
}

/** Key facts, always given to the model so it never has to guess how fees, ownership or privacy work. */
export function factsFor(lang: Lang): string {
  return FAQ.filter((e) => e.id !== 'greeting')
    .map((e) => e[lang])
    .join(' ')
}
