import type { DocBlock } from './types'

export type LegalPageId = 'about' | 'privacy' | 'terms'

export interface LegalPage {
  title: string
  updated: string
  intro: string
  blocks: DocBlock[]
}

/** Where people reach the project. Replace with a mailbox you own once you have one. */
export const CONTACT_URL = 'https://github.com/boyngyn24/openwarranty/issues'
export const SOURCE_URL = 'https://github.com/boyngyn24/openwarranty'
export const SECURITY_URL = 'https://github.com/boyngyn24/openwarranty/security/advisories/new'

const en: Record<LegalPageId, LegalPage> = {
  about: {
    title: 'About OpenWarranty',
    updated: 'Last updated: 3 December 2026',
    intro: 'OpenWarranty is a free, open-source tool that helps you keep proof of your devices and their warranties.',
    blocks: [
      { type: 'h3', text: 'What it does' },
      {
        type: 'p',
        text: 'You record a device (phone, laptop, camera and so on), its purchase and warranty dates and repairs. For important events the app can publish a salted fingerprint (a hash) on Arc Testnet, a public blockchain. Anyone you share a passport link with can check that the record was not changed after the fact.',
      },
      { type: 'h3', text: 'What it does not do' },
      {
        type: 'ul',
        items: [
          'It never publishes names, serial numbers, prices, receipts or photos on the blockchain. Only fingerprints go on chain.',
          'It never asks for your seed phrase or private key, and it cannot move your funds. The only thing a wallet is asked to sign is the anchoring transaction (a small registry call) or a plain login message for the optional encrypted backup.',
          'The wallet that anchors a record is the "record controller". That is not proof of legal ownership of the physical device.',
          'It is a testnet product today. Arc Testnet has no monetary value.',
        ],
      },
      { type: 'h3', text: 'Who builds it' },
      {
        type: 'p',
        text: 'OpenWarranty is an open-source project. The source code, the smart contract and the issue tracker are public, so you can read exactly what the app does.',
      },
      { type: 'note', text: 'Source code: github.com/boyngyn24/openwarranty. Questions or problems: open an issue on that page. Security reports: use the private advisory link in the footer of this page.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Last updated: 3 December 2026',
    intro: 'Short version: your warranty records stay in your browser. The app collects no personal data for advertising or analytics, and puts only fingerprints on the blockchain.',
    blocks: [
      { type: 'h3', text: 'What stays on your device' },
      {
        type: 'ul',
        items: [
          'Product details, purchase and warranty dates, repairs, notes, activity log and photos are stored in your browser (localStorage and IndexedDB), separately for each wallet address.',
          'Receipt and warranty-card files are never uploaded. Only the file name, size and a SHA-256 fingerprint are kept.',
          'Clearing the browser data, or using "Reset demo data", removes these records from the device.',
        ],
      },
      { type: 'h3', text: 'What goes on the blockchain (public and permanent)' },
      {
        type: 'ul',
        items: [
          'A salted fingerprint of each event you anchor, opaque product and event keys, the event type, a version number, a timestamp and the address of the wallet that anchored it.',
          'Everything on a blockchain is public and cannot be deleted. Do not treat your wallet address as private once you anchor a record. Fingerprints reveal nothing about the original text without the private salt.',
        ],
      },
      { type: 'h3', text: 'What the server stores (only if you use these features)' },
      {
        type: 'table',
        head: ['Feature', 'Stored on the server', 'Kept'],
        rows: [
          ['Short passport link', 'Only an encrypted blob. The key stays in the part of the link after #, which is never sent to the server.', 'Up to 180 days'],
          ['Passport cover photo', 'Only an encrypted, resized photo under a random id.', 'Up to 180 days'],
          ['Encrypted backup', 'Only ciphertext, locked with a passphrase you choose, filed under your wallet address. Photos are stored encrypted the same way.', 'Until you delete it'],
          ['Rate limiting', 'Short-lived counters keyed by network address, to stop abuse.', 'About 1 day'],
        ],
      },
      { type: 'p', text: 'The server cannot read passports, backups or photos, because they are encrypted in your browser before upload. If you lose your backup passphrase it cannot be recovered.' },
      { type: 'h3', text: 'Sign-in' },
      {
        type: 'ul',
        items: [
          'EVM wallet: the app only learns your public address. You approve every transaction in your own wallet.',
          'Google: sign-in runs through Circle (user-controlled wallets) and Google. Circle creates a wallet for you and holds the keys under your PIN. The app receives your name and email from Google only to show them to you; they are kept in a short-lived browser cookie and are not stored on our server.',
        ],
      },
      { type: 'h3', text: 'Third parties' },
      {
        type: 'ul',
        items: [
          'Arc Testnet RPC providers and block explorer: they see the blockchain requests your browser makes, including your IP address.',
          'Circle and Google: only if you sign in with Google. Their own privacy policies apply.',
          'Google Fonts: the page loads fonts from Google, which receives your IP address.',
          'Ask AI (optional): when an AI provider is configured, your question, a few passages of the app docs and, only if you switch it on, a short summary of your records are sent through our server to that provider to produce an answer. Nothing is stored by the app. Never type passwords, seed phrases or private keys into Ask AI.',
          'Wallet extensions and WalletConnect (if enabled) follow their own policies.',
        ],
      },
      { type: 'h3', text: 'Cookies and storage' },
      { type: 'p', text: 'The app uses localStorage, IndexedDB and a few session cookies (the Google sign-in session and device token last under an hour; a random device id is kept for up to 30 days so Google sign-in keeps working). It uses no advertising or tracking cookies and no analytics.' },
      { type: 'h3', text: 'Your choices' },
      {
        type: 'ul',
        items: [
          'Export your data as JSON, or reset it, in Settings.',
          'Delete your server backup from the backup card.',
          'Share links expire by themselves. You can stop sharing by not using the link again.',
          'You cannot remove what is already on the blockchain.',
        ],
      },
      { type: 'h3', text: 'Children' },
      { type: 'p', text: 'The app is not directed at children under 13 and does not knowingly collect their data.' },
      { type: 'h3', text: 'Changes and contact' },
      { type: 'p', text: 'We will update this page when the app changes and show the date at the top. For privacy questions, open an issue on the project page linked in the footer.' },
    ],
  },
  terms: {
    title: 'Terms of Use',
    updated: 'Last updated: 3 December 2026',
    intro: 'By using OpenWarranty you agree to these terms. They are written in plain language on purpose.',
    blocks: [
      { type: 'h3', text: '1. The service' },
      { type: 'p', text: 'OpenWarranty is a free, open-source tool to keep warranty records and anchor their fingerprints on Arc Testnet. It is provided "as is", without warranty of any kind, and may change or stop at any time.' },
      { type: 'h3', text: '2. Testnet only' },
      { type: 'p', text: 'The app works on Arc Testnet. Test tokens have no value, the network can be reset, and anchors may disappear if the testnet is reset. Do not rely on it as the only copy of an important document.' },
      { type: 'h3', text: '3. Your records and your wallet' },
      {
        type: 'ul',
        items: [
          'You are responsible for the information you enter and for keeping your wallet, PIN and backup passphrase safe. We cannot recover them.',
          'Records are stored in your browser. Clearing browser data without a backup deletes them.',
          'The record controller is the wallet managing a digital record. It is not proof of legal ownership of the device.',
        ],
      },
      { type: 'h3', text: '4. What an anchor proves' },
      { type: 'p', text: 'An anchor proves that a particular fingerprint existed on Arc at a particular time and has not changed since. It does not prove that the text is true, that a purchase happened, or that a manufacturer or seller accepts the warranty. Evidence labels describe how information was entered; they are not a guarantee by OpenWarranty.' },
      { type: 'h3', text: '5. Acceptable use' },
      {
        type: 'ul',
        items: [
          'Do not use the service to publish illegal content, to deceive others, to impersonate a seller or manufacturer, or to attack the service or its users.',
          'Do not put personal data, secrets or confidential documents into fields you plan to reveal in a shared passport.',
          'We may limit or block abusive use, for example with rate limits.',
        ],
      },
      { type: 'h3', text: '6. Shared passports' },
      { type: 'p', text: 'Anyone who has a full passport link can read the fields you chose to reveal. Treat the link like a key and share it only with people you trust. Text in a passport comes from whoever created it; always check that the events match Arc before relying on it.' },
      { type: 'h3', text: '7. Third-party services' },
      { type: 'p', text: 'Wallets, Circle, Google, RPC providers and AI providers are run by others, under their own terms. We are not responsible for them.' },
      { type: 'h3', text: '8. Liability' },
      { type: 'p', text: 'To the extent the law allows, the project and its contributors are not liable for lost data, lost access, lost tokens or any indirect damage arising from use of the app.' },
      { type: 'h3', text: '9. Open source' },
      { type: 'p', text: 'The code is public on GitHub and you can inspect it. Contributions and bug reports are welcome on the project page.' },
      { type: 'h3', text: '10. Changes and contact' },
      { type: 'p', text: 'We may update these terms and will change the date above. Continuing to use the app means you accept the new version. Contact: open an issue on the project page linked in the footer.' },
    ],
  },
}

const vi: Record<LegalPageId, LegalPage> = {
  about: {
    title: 'Giới thiệu OpenWarranty',
    updated: 'Cập nhật lần cuối: 3 tháng 12 năm 2026',
    intro: 'OpenWarranty là công cụ miễn phí, mã nguồn mở, giúp bạn giữ bằng chứng về thiết bị và bảo hành của mình.',
    blocks: [
      { type: 'h3', text: 'Ứng dụng làm gì' },
      {
        type: 'p',
        text: 'Bạn ghi lại thiết bị (điện thoại, laptop, máy ảnh...), ngày mua, ngày bảo hành và các lần sửa chữa. Với các sự kiện quan trọng, ứng dụng có thể công bố một dấu vân tay có muối (mã băm) lên Arc Testnet, một blockchain công khai. Bất kỳ ai nhận được link passport của bạn đều kiểm tra được hồ sơ có bị sửa sau đó hay không.',
      },
      { type: 'h3', text: 'Ứng dụng không làm gì' },
      {
        type: 'ul',
        items: [
          'Không bao giờ đưa tên, số seri, giá, hóa đơn hay ảnh lên blockchain. Chỉ có dấu vân tay được ghi lên chuỗi.',
          'Không bao giờ hỏi cụm từ khôi phục hay khóa riêng, và không thể chuyển tiền của bạn. Ví chỉ được yêu cầu ký giao dịch neo (một lệnh gọi nhỏ tới registry) hoặc một tin nhắn đăng nhập thuần văn bản cho bản sao lưu mã hóa tùy chọn.',
          'Ví thực hiện việc neo là "người kiểm soát hồ sơ". Điều đó không phải bằng chứng sở hữu hợp pháp thiết bị thật.',
          'Hiện đây là sản phẩm thử nghiệm (testnet). Arc Testnet không có giá trị tiền tệ.',
        ],
      },
      { type: 'h3', text: 'Ai xây dựng' },
      { type: 'p', text: 'OpenWarranty là dự án mã nguồn mở. Mã nguồn, hợp đồng thông minh và trang theo dõi lỗi đều công khai, nên bạn có thể đọc chính xác ứng dụng làm gì.' },
      { type: 'note', text: 'Mã nguồn: github.com/boyngyn24/openwarranty. Câu hỏi hoặc sự cố: mở một issue trên trang đó. Báo cáo bảo mật: dùng liên kết báo cáo riêng ở chân trang này.' },
    ],
  },
  privacy: {
    title: 'Chính sách quyền riêng tư',
    updated: 'Cập nhật lần cuối: 3 tháng 12 năm 2026',
    intro: 'Tóm tắt: hồ sơ bảo hành của bạn nằm trong trình duyệt của bạn. Ứng dụng không thu thập dữ liệu cá nhân để quảng cáo hay phân tích, và chỉ đưa dấu vân tay lên blockchain.',
    blocks: [
      { type: 'h3', text: 'Dữ liệu nằm trên thiết bị của bạn' },
      {
        type: 'ul',
        items: [
          'Thông tin sản phẩm, ngày mua và bảo hành, sửa chữa, ghi chú, nhật ký hoạt động và ảnh được lưu trong trình duyệt (localStorage và IndexedDB), tách riêng theo từng địa chỉ ví.',
          'Tệp hóa đơn và thẻ bảo hành không bao giờ được tải lên. Chỉ giữ tên tệp, kích thước và dấu vân tay SHA-256.',
          'Xóa dữ liệu trình duyệt, hoặc dùng "Xóa dữ liệu demo", sẽ xóa các hồ sơ này khỏi thiết bị.',
        ],
      },
      { type: 'h3', text: 'Dữ liệu được ghi lên blockchain (công khai và vĩnh viễn)' },
      {
        type: 'ul',
        items: [
          'Dấu vân tay có muối của mỗi sự kiện bạn neo, mã sản phẩm và mã sự kiện dạng mờ, loại sự kiện, số phiên bản, thời điểm và địa chỉ ví đã neo.',
          'Mọi thứ trên blockchain đều công khai và không thể xóa. Đừng coi địa chỉ ví là riêng tư sau khi neo hồ sơ. Dấu vân tay không tiết lộ nội dung gốc nếu không có muối bí mật.',
        ],
      },
      { type: 'h3', text: 'Dữ liệu máy chủ lưu (chỉ khi bạn dùng các tính năng này)' },
      {
        type: 'table',
        head: ['Tính năng', 'Máy chủ lưu', 'Thời gian giữ'],
        rows: [
          ['Link passport ngắn', 'Chỉ một khối dữ liệu đã mã hóa. Khóa nằm ở phần link sau dấu #, phần này không bao giờ gửi tới máy chủ.', 'Tối đa 180 ngày'],
          ['Ảnh bìa passport', 'Chỉ một ảnh đã thu nhỏ và mã hóa, dưới một mã ngẫu nhiên.', 'Tối đa 180 ngày'],
          ['Sao lưu mã hóa', 'Chỉ bản mã hóa, khóa bằng mật khẩu do bạn chọn, lưu theo địa chỉ ví. Ảnh cũng được mã hóa tương tự.', 'Đến khi bạn xóa'],
          ['Giới hạn tần suất', 'Bộ đếm ngắn hạn theo địa chỉ mạng, để chặn lạm dụng.', 'Khoảng 1 ngày'],
        ],
      },
      { type: 'p', text: 'Máy chủ không đọc được passport, bản sao lưu hay ảnh, vì chúng được mã hóa ngay trong trình duyệt trước khi tải lên. Nếu bạn mất mật khẩu sao lưu thì không thể khôi phục.' },
      { type: 'h3', text: 'Đăng nhập' },
      {
        type: 'ul',
        items: [
          'Ví EVM: ứng dụng chỉ biết địa chỉ công khai của bạn. Bạn tự duyệt mọi giao dịch trong ví của mình.',
          'Google: đăng nhập chạy qua Circle (ví do người dùng kiểm soát) và Google. Circle tạo ví cho bạn và giữ khóa dưới mã PIN của bạn. Ứng dụng nhận tên và email từ Google chỉ để hiển thị cho bạn; chúng nằm trong cookie ngắn hạn của trình duyệt và không được lưu trên máy chủ của chúng tôi.',
        ],
      },
      { type: 'h3', text: 'Bên thứ ba' },
      {
        type: 'ul',
        items: [
          'Nhà cung cấp RPC Arc Testnet và trình duyệt khối: họ thấy các yêu cầu blockchain mà trình duyệt của bạn gửi, kèm địa chỉ IP.',
          'Circle và Google: chỉ khi bạn đăng nhập bằng Google. Áp dụng chính sách riêng của họ.',
          'Google Fonts: trang tải phông chữ từ Google, nên Google nhận địa chỉ IP của bạn.',
          'Ask AI (tùy chọn): khi có nhà cung cấp AI được cấu hình, câu hỏi của bạn, vài đoạn tài liệu của ứng dụng và, chỉ khi bạn bật, một bản tóm tắt ngắn hồ sơ của bạn được gửi qua máy chủ tới nhà cung cấp đó để tạo câu trả lời. Ứng dụng không lưu gì. Đừng nhập mật khẩu, cụm từ khôi phục hay khóa riêng vào Ask AI.',
          'Tiện ích ví và WalletConnect (nếu bật) theo chính sách riêng của họ.',
        ],
      },
      { type: 'h3', text: 'Cookie và lưu trữ' },
      { type: 'p', text: 'Ứng dụng dùng localStorage, IndexedDB và vài cookie phiên (phiên đăng nhập Google và mã thiết bị có hiệu lực dưới một giờ; một mã thiết bị ngẫu nhiên được giữ tối đa 30 ngày để đăng nhập Google hoạt động). Không có cookie quảng cáo hay theo dõi, và không có công cụ phân tích.' },
      { type: 'h3', text: 'Lựa chọn của bạn' },
      {
        type: 'ul',
        items: [
          'Xuất dữ liệu ra JSON, hoặc xóa dữ liệu, trong Cài đặt.',
          'Xóa bản sao lưu trên máy chủ từ thẻ sao lưu.',
          'Link chia sẻ tự hết hạn. Bạn dừng chia sẻ bằng cách không dùng lại link.',
          'Không thể xóa những gì đã ghi lên blockchain.',
        ],
      },
      { type: 'h3', text: 'Trẻ em' },
      { type: 'p', text: 'Ứng dụng không dành cho trẻ dưới 13 tuổi và không chủ ý thu thập dữ liệu của trẻ.' },
      { type: 'h3', text: 'Thay đổi và liên hệ' },
      { type: 'p', text: 'Chúng tôi sẽ cập nhật trang này khi ứng dụng thay đổi và ghi ngày ở đầu trang. Với câu hỏi về quyền riêng tư, hãy mở một issue trên trang dự án ở chân trang.' },
    ],
  },
  terms: {
    title: 'Điều khoản sử dụng',
    updated: 'Cập nhật lần cuối: 3 tháng 12 năm 2026',
    intro: 'Khi sử dụng OpenWarranty, bạn đồng ý với các điều khoản này. Chúng được viết bằng ngôn ngữ đơn giản có chủ đích.',
    blocks: [
      { type: 'h3', text: '1. Dịch vụ' },
      { type: 'p', text: 'OpenWarranty là công cụ miễn phí, mã nguồn mở, để lưu hồ sơ bảo hành và neo dấu vân tay của chúng lên Arc Testnet. Dịch vụ được cung cấp "nguyên trạng", không kèm bảo đảm nào, và có thể thay đổi hoặc dừng bất cứ lúc nào.' },
      { type: 'h3', text: '2. Chỉ dùng trên testnet' },
      { type: 'p', text: 'Ứng dụng chạy trên Arc Testnet. Token thử nghiệm không có giá trị, mạng có thể bị đặt lại, và các lần neo có thể biến mất nếu testnet bị đặt lại. Đừng dùng nó làm bản duy nhất của một tài liệu quan trọng.' },
      { type: 'h3', text: '3. Hồ sơ và ví của bạn' },
      {
        type: 'ul',
        items: [
          'Bạn chịu trách nhiệm về thông tin mình nhập và về việc giữ an toàn ví, mã PIN và mật khẩu sao lưu. Chúng tôi không thể khôi phục chúng.',
          'Hồ sơ được lưu trong trình duyệt. Xóa dữ liệu trình duyệt mà không có bản sao lưu sẽ làm mất chúng.',
          'Người kiểm soát hồ sơ là ví quản lý một hồ sơ số. Đó không phải bằng chứng sở hữu hợp pháp thiết bị.',
        ],
      },
      { type: 'h3', text: '4. Một lần neo chứng minh điều gì' },
      { type: 'p', text: 'Một lần neo chứng minh một dấu vân tay cụ thể đã tồn tại trên Arc tại một thời điểm cụ thể và không đổi từ đó. Nó không chứng minh nội dung là đúng, rằng giao dịch mua đã xảy ra, hay rằng hãng hoặc người bán chấp nhận bảo hành. Nhãn bằng chứng mô tả cách thông tin được nhập; đó không phải bảo đảm của OpenWarranty.' },
      { type: 'h3', text: '5. Sử dụng chấp nhận được' },
      {
        type: 'ul',
        items: [
          'Không dùng dịch vụ để công bố nội dung bất hợp pháp, lừa dối người khác, mạo danh người bán hoặc nhà sản xuất, hay tấn công dịch vụ và người dùng khác.',
          'Không đưa dữ liệu cá nhân, bí mật hay tài liệu mật vào những trường bạn định tiết lộ trong passport chia sẻ.',
          'Chúng tôi có thể hạn chế hoặc chặn việc lạm dụng, ví dụ bằng giới hạn tần suất.',
        ],
      },
      { type: 'h3', text: '6. Passport chia sẻ' },
      { type: 'p', text: 'Bất kỳ ai có link passport đầy đủ đều đọc được các trường bạn chọn tiết lộ. Hãy coi link như chìa khóa và chỉ chia sẻ cho người bạn tin. Văn bản trong passport do người tạo ra nó viết; luôn kiểm tra các sự kiện có khớp với Arc không trước khi tin.' },
      { type: 'h3', text: '7. Dịch vụ bên thứ ba' },
      { type: 'p', text: 'Ví, Circle, Google, nhà cung cấp RPC và nhà cung cấp AI do bên khác vận hành, theo điều khoản của họ. Chúng tôi không chịu trách nhiệm về các dịch vụ đó.' },
      { type: 'h3', text: '8. Trách nhiệm' },
      { type: 'p', text: 'Trong phạm vi pháp luật cho phép, dự án và những người đóng góp không chịu trách nhiệm về mất dữ liệu, mất quyền truy cập, mất token hay bất kỳ thiệt hại gián tiếp nào phát sinh từ việc dùng ứng dụng.' },
      { type: 'h3', text: '9. Mã nguồn mở' },
      { type: 'p', text: 'Mã nguồn công khai trên GitHub và bạn có thể kiểm tra. Đóng góp và báo lỗi được hoan nghênh trên trang dự án.' },
      { type: 'h3', text: '10. Thay đổi và liên hệ' },
      { type: 'p', text: 'Chúng tôi có thể cập nhật các điều khoản này và sẽ đổi ngày ở trên. Tiếp tục dùng ứng dụng nghĩa là bạn chấp nhận phiên bản mới. Liên hệ: mở một issue trên trang dự án ở chân trang.' },
    ],
  },
}

export const legal = { en, vi }
