# dsh-composer-plus — Composer Plus cho DeepSeek Harness

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · **Tiếng Việt** · [हिन्दी](README.hi.md)

Đây là bản dịch. Phiên bản tham chiếu là tệp [README.md](README.md) bằng tiếng Anh.

Các tính năng tiện ích kiểu Codex cho ứng dụng desktop và giao diện web của [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh): bảng Thay đổi, thẻ ý tưởng tính năng có thể vuốt, tìm kiếm trên thanh bên theo nội dung tin nhắn, hoàn tác lượt kèm khôi phục tệp, xóa cuộc trò chuyện vào Thùng rác, tên dự án bên dưới khung soạn thảo, trạng thái dự án trên thanh bên, lịch sử nhập, phím tắt chế độ kế hoạch, Tiếp tục bằng một cú nhấp, tiếp tục các cuộc trò chuyện đang chạy sau khi khởi động lại, kéo thả trong hàng đợi, liên kết đến phiên, xuất cuộc trò chuyện dạng Markdown, quyền Đánh giá tự động theo từng cuộc trò chuyện, thông báo nền, cuộc trò chuyện với trợ lý Damon, bảng tác vụ cho các cuộc trò chuyện, bộ nhớ dự án, truy cập từ iPhone bằng ứng dụng Tether và tự động cập nhật.

**Tóm tắt trong một dòng:** một plugin duy nhất cho DeepSeek Harness (npm `dsh-composer-plus`, hiện với tên **Composer Plus** trong Cài đặt → Plugin). Plugin thêm: bảng Thay đổi cho git, thẻ ý tưởng tính năng kiểu Tinder, tìm kiếm trên thanh bên có tìm cả từ trong tin nhắn, ↶ hoàn tác lượt (chỉ cuộc trò chuyện, hoặc cả cuộc trò chuyện và tệp), Xóa cuộc trò chuyện, tên dự án bên dưới khung soạn thảo, lịch sử nhập bằng ↑/↓, bật/tắt `/plan` bằng Shift+Tab, ▶ Tiếp tục bằng một cú nhấp, Tiếp tục sau khi khởi động lại, kéo thả để sắp xếp lại hàng đợi, Sao chép liên kết phiên, Xuất dạng Markdown, “Cho phép trong cuộc trò chuyện này” cho Đánh giá tự động, thông báo nền, cuộc trò chuyện với trợ lý Damon, bảng tác vụ cho các cuộc trò chuyện, bộ nhớ dự án, truy cập từ iPhone (Kết nối di động, ứng dụng Tether), 11 ngôn ngữ giao diện bổ sung và tự động cập nhật.

<p align="center"><img src="docs/images/hero.webp" width="820" alt="DeepSeek Harness với Composer Plus: dự án đang chạy hiện biểu tượng xoay trên thanh bên và Bảng thay đổi hiện một git diff"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="Cuộc trò chuyện Damon với bảng trạng thái (dữ liệu mẫu)"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## Mục lục

- [Cách cài đặt](#cách-cài-đặt)
- [Tính năng](#tính-năng)
- [Cài đặt](#cài-đặt)
- [Phím tắt](#phím-tắt)
- [Khả năng tương thích](#khả-năng-tương-thích)
- [Quyền riêng tư và bảo mật](#quyền-riêng-tư-và-bảo-mật)
- [Khắc phục sự cố](#khắc-phục-sự-cố)
- [Giới hạn](#giới-hạn)
- [Câu hỏi thường gặp](#câu-hỏi-thường-gặp)
- [Phát triển](#phát-triển)
- [License](#license)

<!-- END GENERATED CONTENTS -->

Đây là plugin cộng đồng, không chính thức. Việc kiểm tra cập nhật thực hiện lệnh gọi mạng (GitHub releases và npm registry). Tắt **Tự động cập nhật** để dừng các lệnh gọi này khi khởi động. **Gói skill tiếng Thổ Nhĩ Kỳ** (bật theo mặc định) tải turkish-anti-ai-skill từ GitHub và kiểm tra phiên bản mới mỗi ngày một lần, chỉ khi **Ngôn ngữ ứng dụng** là Türkçe; tắt nó trong **Cài đặt → Composer Plus** để dừng các lệnh gọi này. **Ý tưởng tính năng** chỉ gọi mô hình của chính cuộc trò chuyện khi bạn nhấp **Đề xuất tính năng**. **Dự đoán tin nhắn tiếp theo** (mặc định bật) gọi mô hình đã chọn trong Cài đặt (mô hình mặc định của dsh, trừ khi bạn chọn mô hình khác) một lần sau mỗi lượt đã xong, không cần nhấp. Tắt tính năng này trong **Cài đặt → Composer Plus** để dừng các lệnh gọi này. **Hoàn thành khi gõ** (mặc định tắt) gọi mô hình đã chọn cho tính năng này (mặc định là mô hình của dự đoán) mỗi lần bạn dừng gõ, sau khi bạn bật tính năng này. **Cải thiện prompt** chỉ gọi mô hình khi bạn nhấp vào đũa thần. **Bảng tác vụ** gọi mô hình của cuộc trò chuyện mới một lần để tạo nhãn cho mỗi tác vụ mà bạn bắt đầu trên bảng. Với thiết lập **Tóm tắt bằng AI** (mặc định là **Nhanh (không dùng AI)**), bảng cũng gọi mô hình của cuộc trò chuyện đang chạy để viết một ghi chú tiến độ ngắn khi bạn xem tiến độ của tác vụ đó trên bảng hoặc trong Tether. **Kiểm tra mục tiêu** (mặc định bật) gọi mô hình một lần mỗi khi tác tử đánh dấu một `/goal` là hoàn tất trong một vòng tự động. Các tính năng sau mặc định bật và gọi mô hình mà không cần nhấp: **Trợ lý báo tin từ các cuộc trò chuyện** (một lượt của cuộc trò chuyện trợ lý cho mỗi nhóm tin), **Gợi ý bộ nhớ tự động** (tối đa một lệnh gọi sau một lượt đã xong), **Tự động kiểm tra hàng đợi** (mỗi lần bắt đầu tối đa 8 tác vụ trong hàng đợi của Damon), **Tiếp tục mục tiêu** (dsh bắt đầu vòng tiếp theo của một `/goal` đang hoạt động) và **Tiếp tục sau khi khởi động lại** (các cuộc trò chuyện bị ngắt khi dsh đóng). **Tiếp tục sau sự cố AIProxy** (mặc định bật) cũng tiếp tục các cuộc trò chuyện bị ngắt do sự cố AIProxy, tối đa hai lần mỗi giờ trong mỗi cuộc trò chuyện. Khi ngôn ngữ ứng dụng không phải tiếng Anh, **Bảng trạng thái của Trợ lý** (mặc định bật) gọi mô hình mặc định của dsh để dịch các dòng kết quả mới của tác vụ subagent. **Các bước đã lên kế hoạch** (mặc định bật) thêm khoảng 500 token vào các yêu cầu của cuộc trò chuyện. Bạn có thể tắt từng tính năng trong **Cài đặt → Composer Plus**. **Kết nối di động** (mặc định tắt) chỉ nhận kết nối iPhone từ mạng cục bộ hoặc tailnet của bạn sau khi bạn bật tính năng này.

## Cách cài đặt

**Ứng dụng desktop:** Cài đặt → Plugin → **Thêm plugin** → nhập `dsh-composer-plus` → **Bật ngay**.
Bạn cũng có thể dán `https://github.com/furkancak1r/dsh-composer-plus` thay cho tên npm.

**Profile web / CLI:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

Sau đó khởi động lại dsh. (CLI không cài được vào profile desktop; ứng dụng tự quản lý profile này.)

> pnpm của dsh bỏ qua các phiên bản ra mắt chưa đủ 24 giờ. Ngay sau một bản phát hành, hãy thêm số phiên bản: `dsh-composer-plus@1.59.0`.

## Tính năng

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[Bảng thay đổi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-changespanel)
- <a id="feature-featureideas"></a>[Ý tưởng tính năng](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[Tìm trong nội dung](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[Hoàn tác lượt](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[Xóa cuộc trò chuyện](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-deletechat)
- <a id="feature-projectname"></a>[Tên dự án trong khung soạn](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-projectname)
- <a id="feature-inputhistory"></a>[Lịch sử nhập](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Chế độ kế hoạch bằng Shift+Tab](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[Giữ con trỏ trong khung soạn thảo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[Dán văn bản dài thành tệp](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-longpaste)
- <a id="feature-questionfit"></a>[Vừa thẻ câu hỏi với cửa sổ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-questionfit)
- <a id="feature-headerfit"></a>[Vừa tiêu đề cuộc trò chuyện với cửa sổ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-headerfit)
- <a id="feature-windowsize"></a>[Ghi nhớ kích thước cửa sổ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Giao diện tối Codex](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[Biểu tượng đang chạy nhẹ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[Hiệu ứng chuyển động giao diện](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[Subagent đang chạy trong tiêu đề cuộc trò chuyện](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[Tiếp tục bằng một cú nhấp](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[Tiếp tục sau khi khởi động lại](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[Tiếp tục sau sự cố AIProxy](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[Kéo thả hàng đợi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[Sửa tin nhắn trong hàng đợi tại chỗ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[Ưu tiên tin nhắn gửi sau khi Dừng](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[Sao chép liên kết phiên](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[Sao chép liên kết tin nhắn](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[Xuất cuộc trò chuyện dạng Markdown](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[Sao chép đường dẫn dự án](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[Ghim dự án](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[Tìm dự án trong cuộc trò chuyện mới](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[Không gian làm việc mặc định cho Phiên mới](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[Tìm trong cuộc trò chuyện](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[Branch riêng cho từng cuộc trò chuyện](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[Dọn worktree đã hợp nhất](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[Branch trong cây không gian làm việc](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[Dự đoán tin nhắn tiếp theo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[Hoàn thành khi gõ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[Cải thiện prompt](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[Kiểm tra mục tiêu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[Tiếp tục mục tiêu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[Tiếp tục trong cuộc trò chuyện mới](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[Phân tích ngữ cảnh](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[Các bước đã lên kế hoạch](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[Mô hình cố vấn](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-advisor)
- <a id="feature-turkishskill"></a>[Gói skill tiếng Thổ Nhĩ Kỳ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[Gỡ rối codebase](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[Tệp được bảo vệ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[Lệnh bị chặn](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[Bảng tác vụ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-taskboard)
- <a id="feature-pdos"></a>[Hôm nay và tác vụ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-pdos)
- <a id="feature-watchers"></a>[Trình theo dõi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-watchers)
- <a id="feature-durablejobs"></a>[Công việc lưu lâu dài](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[Khởi chạy dsh khi đăng nhập](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Bộ nhớ ảo Damon](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[Trợ lý](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-assistant)
- <a id="feature-assistantapart"></a>[Trợ lý tách khỏi các cuộc trò chuyện](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[Trợ lý chỉ hiện tin nhắn](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[Khung nổi bật của trợ lý](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[Trợ lý luôn rảnh](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[Trợ lý báo tin từ các cuộc trò chuyện](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[Bảng trạng thái của Trợ lý](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[Tự động kiểm tra hàng đợi](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[Thẻ trả lời của trợ lý](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[Bộ nhớ dự án](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[Lịch sử phiên bản bộ nhớ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[Xuất bộ nhớ ra AGENTS.md](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[Liên kết nguồn của ghi chú bộ nhớ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[Sao chép bộ nhớ sang dự án khác](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[Tìm ghi chú bộ nhớ đã lỗi thời](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[Không dùng bộ nhớ trong cuộc trò chuyện này](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[Gợi ý bộ nhớ tự động](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[Cho phép trong cuộc trò chuyện này](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[Từ chối kèm ghi chú](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[Nhập giá trị bí mật](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-secretinput)
- <a id="feature-quotereply"></a>[Trích dẫn khi trả lời](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-quotereply)
- <a id="feature-previewquote"></a>[Trích dẫn từ bản xem trước tệp](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-previewquote)
- <a id="feature-sidechat"></a>[Trò chuyện phụ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[Ghi chú diff](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[Trạng thái dự án](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[Branch Git trên dòng cuộc trò chuyện](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[Đánh dấu tất cả là đã đọc](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[Ưu tiên dự án đang hoạt động](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[Bộ lọc dự án gần đây](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[Thu gọn tất cả dự án](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[Sắp xếp theo trạng thái](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-statusorder)
- <a id="feature-notifications"></a>[Thông báo nền](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-notifications)
- <a id="feature-idleswitch"></a>[Mở cuộc trò chuyện đang chờ khi không hoạt động](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[Cuộc trò chuyện đang chờ tiếp theo](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[Nút lựa chọn](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[Nút Phê duyệt](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-approvebutton)
- <a id="feature-language"></a>[Ngôn ngữ ứng dụng](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-language)
- <a id="feature-mobileconnect"></a>[Kết nối di động (iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[Máy tính từ xa](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[Tự động cập nhật](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[Bộ lọc bật/tắt](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[Bộ lọc danh mục](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[Báo cáo issue](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-issuereport)
- <a id="feature-backup"></a>[Sao lưu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-backup)
- <a id="feature-autobackup"></a>[Tự động sao lưu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[Kiểm tra sức khỏe nhật ký phiên](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[Bảng điều khiển cứu hộ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[Hồ sơ tác nhân](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[Nhật ký kiểm toán hành động](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[Chẩn đoán](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[Thời gian trả lời](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[Kiểm tra tệp hướng dẫn](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[Cảnh báo quy tắc bị mất](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[Khóa rà soát](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-reviewlock)
- <a id="feature-testgate"></a>[Cổng kiểm thử](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md#feature-testgate)

<!-- END GENERATED FEATURES -->

Nút, chú thích khi di chuột, thông báo trong ứng dụng và thông báo hệ thống đều theo ngôn ngữ dsh đã chọn (xem phần Ngôn ngữ ứng dụng bên dưới).

## Cài đặt

Bạn có thể bật hoặc tắt riêng từng tính năng: dsh **Cài đặt → Composer Plus**. Mỗi dòng có một ảnh chụp màn hình nhỏ: di chuột lên để xem ảnh lớn hơn, nhấp để mở ở kích thước đầy đủ (`Esc` để đóng). Ô **Tìm tính năng** ở đầu trang lọc trang theo tên hoặc mô tả (mọi ngôn ngữ, không phân biệt chữ hoa/thường và dấu); `Esc` xóa nội dung ô. Bên cạnh, **Tất cả**, **Bật** và **Tắt** hiện mọi tính năng, chỉ các tính năng đang bật, hoặc chỉ các tính năng đang tắt (tắt **Bộ lọc bật/tắt** để ẩn các nút này). Sau đó, menu **Danh mục** chỉ hiện các tính năng của một phần trong dsh, ví dụ **Khung soạn và hàng đợi** (tắt **Bộ lọc danh mục** để ẩn menu này). Mỗi dòng có một công tắc và một mô tả ngắn. Dấu **?** nhỏ sau tên một dòng mở dòng của tính năng đó trong [trang tính năng](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/vi.md) theo ngôn ngữ giao diện của dsh. Thay đổi có hiệu lực ngay, không cần khởi động lại, và được ghi nhớ trên thiết bị đó. Mọi tính năng đều bật theo mặc định, trừ 15 tính năng sau: **Kết nối di động (iPhone)**, **Máy tính từ xa**, **Hoàn thành khi gõ**, **Branch trong cây không gian làm việc**, **Tự động sao lưu**, **Mô hình cố vấn**, **Giao diện tối Codex**, **Dán văn bản dài thành tệp**, **Khởi chạy dsh khi đăng nhập**, **Dọn worktree đã hợp nhất**, **Hồ sơ tác nhân**, **Nhật ký kiểm toán hành động**, **Kiểm tra tệp hướng dẫn**, **Khóa rà soát** và **Cổng kiểm thử**. Công tắc bạn đã tắt sẽ vẫn tắt. Host của dsh giữ công tắc của từng tính năng có công việc chạy trong Host, nên công tắc đó áp dụng cho mọi cửa sổ và vẫn còn sau khi khởi động lại. Host cũng giữ lựa chọn **Mô hình** của **Dự đoán tin nhắn tiếp theo**, của **Hoàn thành khi gõ** (mặc định là **Giống dự đoán tin nhắn tiếp theo**), của **Cải thiện prompt**, của **Kiểm tra mục tiêu** (cả hai mặc định là **Giống mô hình của cuộc trò chuyện**), và **Giới hạn thời gian** của **Cho phép trong cuộc trò chuyện này** (mặc định là 1 giờ). **Tìm trong nội dung** chỉ thay đổi sau khi khởi động lại dsh (dsh đọc cài đặt này lúc khởi động); trước đó, dòng của tính năng hiện **Khởi động lại dsh để áp dụng thay đổi này.**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="Cài đặt → Composer Plus: ô tìm tính năng, bộ chọn ngôn ngữ, dòng cập nhật và một công tắc cho mỗi tính năng, kèm ảnh xem trước khi di chuột"></p>

### Ngôn ngữ ứng dụng

Mở **Cài đặt → Composer Plus → Ngôn ngữ ứng dụng** và chọn **Ngôn ngữ hệ thống** hoặc một trong 13 ngôn ngữ:

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="Giao diện DeepSeek Harness đã chuyển sang Türkçe"></p>

Toàn bộ ứng dụng chuyển ngôn ngữ ngay lập tức. Lựa chọn này là cài đặt `locale.preference` đã lưu của chính dsh (cùng cài đặt với Chung → Ngôn ngữ), nên vẫn được giữ sau khi khởi động lại. **Ngôn ngữ hệ thống** xóa lựa chọn đó: ứng dụng desktop theo ngôn ngữ của hệ điều hành, giao diện web theo ngôn ngữ của trình duyệt, và ngôn ngữ chưa được hỗ trợ sẽ chuyển về tiếng Anh. Việc cài plugin không bao giờ ghi đè ngôn ngữ bạn đã chọn.

Mỗi gói có 6.845 chuỗi văn bản: mọi văn bản giao diện của dsh `0.2.2-rc.5`, `0.2.3-alpha.2` và `0.2.3-alpha.3` (cuộc trò chuyện, thanh bên, cài đặt, phê duyệt, tác vụ tự động, xem trước tệp, trình quản lý plugin, chợ plugin), các điều khiển riêng của plugin và plugin phổ biến [dsh-rewind](https://github.com/SiriLee/dsh-rewind). Những phần không được dịch: tin nhắn của bạn, đầu ra của mô hình, mã, tên lệnh gạch chéo (`/plan`, `/compact`), nhãn do nhà cung cấp đặt như mức suy luận `High`, văn bản của plugin khác, và menu gốc/hộp thoại cập nhật của ứng dụng desktop (dsh chỉ cung cấp các phần này bằng tiếng Anh/tiếng Trung). Chuỗi mới do phiên bản dsh mới hơn thêm vào sẽ hiện bằng tiếng Anh cho đến khi các gói được cập nhật. Nếu một plugin khác đã cung cấp một ngôn ngữ, plugin đó giữ ngôn ngữ ấy. Từ dsh 0.2.2, chính dsh cung cấp 日本語, Español, Français, Deutsch và Русский: với các ngôn ngữ này, văn bản của chính dsh được dùng, còn gói chỉ thêm văn bản của plugin (Português (Brasil) vẫn là ngôn ngữ riêng bên cạnh Português của dsh).

## Phím tắt

| Phím | Ở đâu | Tác dụng |
|---|---|---|
| `↑` / `↓` | khung soạn thảo trống | tin nhắn đã gửi trước đó / tiếp theo |
| `Shift+Tab` | khung soạn thảo | thêm/xóa `/plan `, hoặc thoát chế độ kế hoạch |
| `↑` / `↓` | tay nắm hàng đợi đang có tiêu điểm | di chuyển tin nhắn trong hàng đợi |
| `Esc` | khi đang kéo | hủy thao tác di chuyển |
| `→` / `←` | trang Ý tưởng tính năng | xây dựng / bỏ qua thẻ trên cùng |
| `↓` | trang Ý tưởng tính năng | lưu thẻ trên cùng vào danh sách Để sau của dự án |
| `↑` | trang Ý tưởng tính năng | xây dựng thẻ trên cùng ngay, không cần kế hoạch |
| `Z` | trang Ý tưởng tính năng | khôi phục thẻ vừa bỏ qua |
| `Enter` | menu dự án của cuộc trò chuyện mới, ô tìm kiếm | chọn kết quả đầu tiên |
| `↑` / `↓` | menu dự án của cuộc trò chuyện mới | di chuyển qua các dự án đang hiện |
| `Esc` | menu dự án của cuộc trò chuyện mới, ô tìm kiếm | xóa nội dung tìm kiếm (nhấn lần nữa để đóng menu) |
| `Tab` | khung soạn thảo trống có dự đoán | đưa dự đoán vào khung soạn thảo |
| `Tab` | phần hoàn thành màu xám sau con trỏ | thêm phần hoàn thành vào tin nhắn |
| `Esc` | khung soạn thảo trống có dự đoán | ẩn dự đoán |
| `Cmd/Ctrl+Z` | khung soạn thảo, sau khi dùng **Cải thiện prompt** | đưa văn bản bạn đã gõ trở lại |
| `Esc` | khung soạn thảo, khi **Cải thiện prompt** đang chạy | hủy cải thiện |
| `Enter` / `Esc` | trình sửa tin nhắn trong hàng đợi | lưu / hủy chỉnh sửa |
| `Cmd+F` trên Mac, `Ctrl+F` trên Windows và Linux | cuộc trò chuyện đang mở | mở **Tìm trong cuộc trò chuyện** |
| `Enter` / `Shift+Enter`, `↓` / `↑` | ô **Tìm trong cuộc trò chuyện** | kết quả khớp tiếp theo / trước đó |
| `Esc` | ô **Tìm trong cuộc trò chuyện** | đóng ô |
| `Cmd+Shift+E` trên Mac, `Ctrl+Shift+E` trên Windows và Linux | bất kỳ đâu trong dsh | mở **Cuộc trò chuyện đang chờ tiếp theo** (đổi trong trang phím tắt của dsh) |
| `Cmd+Shift+K` trên Mac, `Ctrl+Shift+K` trên Windows và Linux | bất kỳ đâu trong dsh | mở **Bảng tác vụ** (đổi trong trang phím tắt của dsh) |
| `1`–`9` | thẻ câu hỏi của dsh, không phải trong ô trả lời | chọn lựa chọn đó (**Nút lựa chọn**) |

Khi menu `/` hoặc `@` đang mở, menu đó giữ các phím này cho riêng nó.

## Khả năng tương thích

Đã kiểm thử trên dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.3.0-rc.2`, `0.3.0-rc.5` và `0.4.0-alpha.1` (web). Ứng dụng desktop chưa được kiểm thử trên phiên bản này. CI chạy kiểm thử ở mỗi lần push. Trên `0.3.0-rc.5` và `0.4.0-alpha.1` (2026-12-24), 103 trên 107 kiểm thử trình duyệt đạt. 4 kiểm thử còn lại cũng lỗi trên `0.3.0-rc.4`.

## Quyền riêng tư và bảo mật

- **Tiếp tục:** endpoint cục bộ có xác thực chỉ tiếp tục lượt bị ngắt gần nhất, từ chối yêu cầu cũ hoặc trùng lặp, và giữ nguyên các hook phê duyệt hiện có. Endpoint này không gửi tin nhắn mới của người dùng.
- **Tiếp tục sau khi khởi động lại:** bật theo mặc định. Tắt trong **Cài đặt → Composer Plus**. Phần Host chỉ lưu ID cuộc trò chuyện và thời điểm bắt đầu trong `$DSH_HOME/storages/dsh-composer-plus/resume.json` (chỉ chủ sở hữu có quyền truy cập), và tệp này không rời khỏi máy của bạn. Phần này chỉ tiếp tục một cuộc trò chuyện khi nhật ký của chính dsh cho biết dsh (không phải bạn) đã dừng lượt cuối. Phê duyệt và Đánh giá tự động áp dụng cho lượt được tiếp tục như thường lệ. Lượt này gọi mô hình của cuộc trò chuyện.

- **Bảng thay đổi:** git chạy ở chế độ chỉ đọc trên máy của bạn, trong thư mục của chính cuộc trò chuyện, qua kênh `/api` có xác thực của dsh. Tính năng không bao giờ commit, stage hay fetch, và chỉ hiện các đường dẫn mà chính git liệt kê. Cây liệt kê tối đa 1000 branch cục bộ và từ xa, và hiển thị 300 commit mới nhất của một branch: chỉ theo nhánh cha đầu tiên, nên một commit merge đại diện cho các commit mà nó mang vào. Cây không bao giờ chuyển branch (checkout). **Cuộc trò chuyện này** đọc nhật ký riêng của cuộc trò chuyện để tìm các tệp mà công cụ tệp của nó đã ghi, rồi so sánh chúng với snapshot Hoàn tác lượt của cuộc trò chuyện trong một thư mục tạm bị xóa ngay; chế độ này không ghi gì vào repository của bạn hay vào kho snapshot.
- **Ý tưởng tính năng:** không có gì chạy cho đến khi bạn nhấp **Đề xuất tính năng**. Khi đó, phần Host chỉ đọc thư mục của chính cuộc trò chuyện (trình duyệt không bao giờ gửi đường dẫn): tên các mục ở cấp cao nhất, 6 kB đầu của README, AGENTS.md và tệp manifest (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …), dàn ý phần còn lại của README (tiêu đề, hàng của bảng, mục danh sách; tối đa 6 kB) và tiêu đề các commit mới nhất (`git log --format=%s`, tối đa 6 kB), tổng cộng tối đa 28 kB. Phần Host bỏ qua `.env*`, các tệp khóa và các thư mục như `node_modules`, và chỉ đọc tệp thông thường nằm trong thư mục: symlink trỏ ra ngoài thư mục, FIFO hoặc tệp thiết bị đều bị bỏ qua. Bản tóm tắt này được gửi đến mô hình mà cuộc trò chuyện đang dùng, qua cài đặt nhà cung cấp của chính dsh, dưới dạng một yêu cầu duy nhất; bản tóm tắt không được thêm vào cuộc trò chuyện nào. Không có gì được ghi vào dự án. Ý tưởng được vuốt sang phải bắt đầu một cuộc trò chuyện mới ở chế độ kế hoạch, nên phê duyệt và xem xét kế hoạch vẫn áp dụng như thường lệ. **Xây dựng ngay** bắt đầu cuộc trò chuyện không có chế độ kế hoạch: mô hình có thể thay đổi tệp ngay, với các phê duyệt thường lệ của cuộc trò chuyện và Đánh giá tự động. Các ý tưởng lưu để làm sau (tiêu đề, tóm tắt, lý do, công sức) được lưu cùng đường dẫn thư mục của dự án trong `storages/dsh-composer-plus/later.json` dưới thư mục home của dsh (tệp chỉ chủ sở hữu truy cập được); không có gì đi vào dự án. Lịch sử các ý tưởng đã đề xuất (tiêu đề, tóm tắt, lý do, công sức, ngày, đã bắt đầu hay chưa) được lưu theo cùng cách trong `storages/dsh-composer-plus/idea-history.json`, tối đa 200 cho mỗi dự án (ý tưởng cũ nhất bị xóa trước); các tiêu đề trong đó được gửi tới mô hình cùng lần **Đề xuất tính năng** hoặc **Lấy gợi ý** tiếp theo của dự án đó. Trang **Lấy gợi ý** gửi cùng bản tóm tắt theo cùng cách, chỉ khi bạn nhấp **Lấy gợi ý**.
- **Tìm trong nội dung:** không có mã mới nào tìm trong cuộc trò chuyện của bạn: plugin chỉ bật chỉ mục tin nhắn của chính dsh (SQLite FTS5, `dsh-session-query-sqlite`) và cấp cho chỉ mục một tệp, `$DSH_HOME/cache/composer-plus/session-search.db` (tệp và thư mục chỉ chủ sở hữu truy cập được). Tệp này chứa văn bản tin nhắn của bạn và của trợ lý, nên cần được bảo vệ như nhật ký trò chuyện trong `$DSH_HOME/sessions`. Không có gì rời khỏi máy của bạn. Đây là bản sao mà dsh có thể tạo lại: bạn có thể xóa tệp khi dsh đang đóng. Công tắc nằm trong `$DSH_HOME/storages/dsh-composer-plus/content-search.json`.
- **Hoàn tác lượt:** trước mỗi tin nhắn của bạn, Host chụp một snapshot git của thư mục cuộc trò chuyện vào kho riêng của nó, `$DSH_HOME/cache/composer-plus/rollback/<chat>.git` (thư mục chỉ chủ sở hữu truy cập được). Kho này chứa bản sao các tệp trong thư mục mà git nhìn thấy (không gồm tệp bị bỏ qua), nên cần được bảo vệ như chính dự án. Host đọc các object trong repository của bạn (không sao chép những gì git đã có) và không bao giờ ghi vào index, `HEAD`, branch, tag, stash hay config của repository. Thay đổi duy nhất git tạo ra ở đó là dấu thời gian mới hơn trên các tệp object được dùng lại (việc này làm `git gc` dọn chúng muộn hơn). Hoàn tác kèm tệp chỉ ghi tệp thông thường bên trong thư mục cuộc trò chuyện; nó bỏ qua symlink, pipe và mọi thứ nằm ngoài thư mục. Không có gì rời khỏi máy của bạn. Bạn có thể xóa kho này khi dsh đang đóng (khi đó hoàn tác chỉ áp dụng cho cuộc trò chuyện, cho đến khi có tin nhắn mới). **Xóa cuộc trò chuyện** cũng xóa kho của cuộc trò chuyện đó. Công tắc nằm trong `$DSH_HOME/storages/dsh-composer-plus/rollback.json`. Hoàn tác kèm tệp cũng giữ các tệp như trạng thái ngay trước lần hoàn tác (`refs/r/…` trong cùng kho), để dùng cho **Làm lại**; các lần hoàn tác đã được làm lại được liệt kê trong `$DSH_HOME/storages/dsh-composer-plus/redone.json` (chỉ chủ sở hữu truy cập được).
- **Mở issue trên GitHub** (Ý tưởng tính năng → danh sách **Để sau**): chỉ chạy khi bạn nhấp vào. Phần Host chạy GitHub CLI của chính bạn (`gh issue create`) trong thư mục của cuộc trò chuyện, với tiêu đề và tóm tắt đã lưu của ý tưởng (và lý do nó quan trọng); `gh` dùng thông tin đăng nhập riêng của nó và remote GitHub của thư mục, nên issue được tạo trong repository đó bằng tài khoản của bạn, và GitHub hiển thị issue cho mọi người có thể xem repository đó. dsh xóa các biến có tên giống token khỏi những lệnh mà nó khởi chạy; nếu bạn đã cung cấp token cho `gh` qua `GH_TOKEN` hoặc `GITHUB_TOKEN`, plugin chỉ chuyển các biến này cho `gh`. Liên kết issue được lưu cùng ý tưởng trong `later.json`.
- **Báo cáo issue** (Cài đặt → Composer Plus → **Báo cáo issue…**, hoặc menu **…** của một cuộc trò chuyện → **Báo cáo issue về Composer Plus…**): không có gì chạy cho đến khi bạn nhấp. **Viết bản nháp** chỉ gửi loại issue và văn bản bạn đã gõ (không gửi cuộc trò chuyện, không gửi dự án) đến mô hình mặc định của dsh, trong một lần gọi. Phần Host thêm một dòng với phiên bản của Composer Plus, dsh và hệ điều hành, và thay đường dẫn thư mục home của bạn bằng `~`. **Mở issue** chạy GitHub CLI của chính bạn (`gh issue create --repo furkancak1r/dsh-composer-plus`) bằng đăng nhập `gh` của bạn, nên issue được công khai và hiển thị tài khoản GitHub của bạn. Văn bản trông giống khóa, token hoặc mật khẩu sẽ bị từ chối và không rời khỏi máy Mac của bạn.
- **Các cuộc trò chuyện đã thay đổi tệp này** (Thay đổi, menu "…" của một tệp): phần Host đọc nhật ký của các cuộc trò chuyện có thư mục nằm trong cùng repository, theo đúng cách dsh lưu chúng, rồi trả về tiêu đề của từng cuộc trò chuyện, thời gian và dòng đầu tiên của yêu cầu; phần Host không bao giờ mở chính tệp đó.
- **Branch Git trên dòng cuộc trò chuyện:** phần Host chạy `git branch --show-current` (chỉ đọc) trong thư mục của cuộc trò chuyện khi một lượt bắt đầu và khi kết thúc, và chỉ lưu ID cuộc trò chuyện, tên branch và thời gian trong `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` (tệp chỉ chủ sở hữu truy cập được, 2000 cuộc trò chuyện mới nhất). Công tắc nằm trong `branches.json` bên cạnh.
- **Tìm trong cuộc trò chuyện** chỉ chạy trong trang: tính năng đọc văn bản mà trang hiển thị và không gửi gì cả.
- **Xuất cuộc trò chuyện dạng Markdown:** phần Host chỉ đọc nhật ký riêng của cuộc trò chuyện (chính các tin nhắn mà dsh hiển thị) và đưa chúng cho trang; phần này không đọc tệp nào của dự án và không gửi gì qua mạng. Markdown chỉ đi vào bộ nhớ tạm của bạn hoặc vào tệp mà bạn lưu.
- **Xóa cuộc trò chuyện:** chuyển các thư mục nhật ký riêng của cuộc trò chuyện (`$DSH_HOME/sessions/<project>/<chat>`) vào Thùng rác. Tính năng không động đến thư mục dự án.
- **Cho phép trong cuộc trò chuyện này:** các quyền được lưu cùng thời điểm cấp trong `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` (chỉ chủ sở hữu có quyền truy cập). Mỗi quyền áp dụng cho đúng một công cụ trong một cuộc trò chuyện, cho đến khi hết giới hạn thời gian (mặc định 1 giờ). Nếu công cụ đó có thể ghi, quyền cũng bao gồm mọi thao tác ghi. Thu hồi quyền từ nhãn ở phần đầu.
- Đánh giá tự động vẫn chạy ở mọi lệnh gọi; lỗi đánh giá không bao giờ được tự động cho phép.
- **Kết nối di động:** tắt cho đến khi bạn bật. Khi bật, phần Host chạy gateway Tether: HTTPS trên cổng 19390, chỉ nhận kết nối từ mạng con Wi-Fi và tailnet của bạn (100.64.0.0/10), và một trang ghép nối tại `127.0.0.1:19391` (chỉ máy Mac này). Điện thoại cần một mã dùng một lần từ mã QR (hiệu lực 5 phút) và bạn phải nhấp **Approve** trên máy Mac. Điện thoại ghim (pin) chứng chỉ của gateway. Máy Mac chỉ giữ hash của token của từng điện thoại (30 ngày, được gia hạn khi còn dùng); **Remove** đóng ngay các kết nối của điện thoại đó. Điện thoại chỉ gọi được một danh sách cho phép gồm các phương thức dsh (cuộc trò chuyện, prompt, tệp đính kèm, lệnh gạch chéo, phê duyệt, câu hỏi, mô hình, agent, mục tiêu), không gọi được cài đặt, thông tin xác thực, trình duyệt tệp hay terminal. "Tailscale only" từ chối mọi kết nối từ mạng cục bộ, kể cả các kết nối đang mở. Nhật ký truy cập giữ 200 lần thử kết nối mới nhất (thời gian, địa chỉ IP, tên thiết bị, được cho phép hay bị từ chối, và lý do) trong `access.json`; nhật ký không bao giờ chứa token hay mã ghép nối. Dữ liệu: `$DSH_HOME/storages/dsh-composer-plus/mobile/` (tệp chỉ chủ sở hữu truy cập được). Chi tiết: [tether/README.md](tether/README.md).
- **Máy tính từ xa:** tắt cho đến khi bạn bật trên từng máy Mac. **Cho phép máy tính khác mở máy Mac này** mở một cổng HTTPS thứ hai (19392) chỉ trên địa chỉ Tailscale của máy Mac này (không trên Wi-Fi, không quảng bá qua Bonjour). Máy Mac khác cần một liên kết ghép nối dùng một lần (hiệu lực 5 phút), chứng chỉ khớp (được ghim) và bạn phải nhấp **Phê duyệt**. Máy Mac này chỉ giữ hash của token của máy đó. Máy tính đã ghép nối có toàn quyền điều khiển dsh trên máy Mac này, như khi bạn dùng tại đây: các cuộc trò chuyện, mô hình, công cụ, tệp và terminal. Xóa máy đó trong bảng Cài đặt, và các kết nối của nó đóng ngay. Máy Mac mở một máy khác giữ token của máy tính đó trong `$DSH_HOME/storages/dsh-composer-plus/computers.json` (chỉ chủ sở hữu truy cập được). Máy này mở một relay trên `127.0.0.1` cho từng máy tính bạn chọn. Trang nhận một liên kết dùng một lần (hiệu lực 60 giây), và relay chỉ nhận trang của chính nó (địa chỉ của nó, không nhận trang web nào khác). Trang của máy Mac kia trong cửa sổ này có thể đọc tên và trạng thái các máy tính của máy Mac này (không có địa chỉ, không có token) và có thể chuyển cửa sổ này giữa các máy đó. Trang đó không thể thêm, đổi tên hoặc xóa máy tính, và không thể thay đổi cài đặt của máy Mac này.
- **Cập nhật:** phần Host hỏi `api.github.com` về bản phát hành mới nhất và hỏi `registry.npmjs.org` về đúng phiên bản đó; không có thông tin nào về bạn hay cuộc trò chuyện của bạn được gửi đi. Việc cài đặt dùng trình quản lý plugin của dsh (`pnpm add dsh-composer-plus@<version>`; khi dsh 0.2.1 từ chối lệnh đó cho một plugin đã cài, dùng `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`, và sau đó profile ghi URL đó làm nguồn của plugin), nên các bước kiểm tra registry, script và khả năng tương thích phiên bản của chính dsh đều được áp dụng. Thẻ tiền phát hành (pre-release) và phiên bản cũ hơn không bao giờ được cài.
- **Gói skill tiếng Thổ Nhĩ Kỳ:** bật theo mặc định, và chỉ hoạt động khi ngôn ngữ ứng dụng là Türkçe: trình duyệt báo cho phần Host ngôn ngữ giao diện của dsh. Sau đó, nhiều nhất mỗi ngày một lần, phần Host hỏi `api.github.com` về commit mới nhất của `yucezerey/turkish-anti-ai-skill` và danh sách tệp của nó, rồi tải các tệp Markdown đã thay đổi từ `raw.githubusercontent.com`. GitHub thấy địa chỉ IP của bạn, như mỗi lần kiểm tra cập nhật; không có gì về bạn hay các cuộc trò chuyện được gửi đi. Chỉ giữ các tệp `.md` thông thường trong thư mục `skills/turkish-anti-ai-skill/` (tối đa 20 tệp và 1 MB), và mỗi tệp phải khớp với id của nó trong danh sách tệp của GitHub. Bản sao nằm trong `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>` (chỉ chủ sở hữu) và được thêm vào danh sách skill của dsh; không tập lệnh nào của gói được chạy. Công tắc và ngôn ngữ báo gần nhất nằm trong `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json`. Tắt nó sẽ gỡ skill và xóa bản sao.
- **Đếm lượt dùng:** phần Host yêu cầu GitHub hai tệp nhỏ trong bản phát hành của phiên bản đã cài (`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`): `active.txt` mỗi ngày một lần, và `installed.txt` chỉ một lần cho mỗi thư mục home của dsh. GitHub đếm các yêu cầu này theo từng tệp, nên tác giả chỉ thấy có bao nhiêu bản sao của mỗi phiên bản đã yêu cầu `active.txt` trong ngày đó, và tổng cộng bao nhiêu bản sao đã yêu cầu `installed.txt` (số bản sao). Yêu cầu không có id, cookie hay dữ liệu nào về bạn hoặc các cuộc trò chuyện của bạn; GitHub thấy địa chỉ IP của bạn, giống như mỗi lần kiểm tra cập nhật. Ngày của yêu cầu `active.txt` gần nhất được lưu trong `$DSH_HOME/storages/dsh-composer-plus/active.json`, còn dấu cho biết `installed.txt` đã được đếm được lưu trong `$DSH_HOME/storages/dsh-composer-plus/installed.json`. Bản git checkout của kho này và bản sao đã đổi tên không gửi gì. Không có công tắc cho việc này.
- **Dự đoán tin nhắn tiếp theo:** mặc định bật. Tắt tính năng này trong **Cài đặt → Composer Plus** để dừng các lệnh gọi mô hình này. Sau mỗi lượt đã xong, phần Host gửi các tin nhắn của chính bạn trong cuộc trò chuyện và các câu trả lời dạng văn bản của tác tử (không có đầu ra công cụ, ngữ cảnh ẩn hay phần suy luận), tối đa khoảng 6.000 ký tự (phần mới nhất), đến mô hình đã chọn (mô hình mặc định của dsh, trừ khi bạn chọn mô hình khác). Nội dung này đi qua cài đặt nhà cung cấp của chính dsh, dưới dạng một yêu cầu duy nhất. Không có gì được lưu vào cuộc trò chuyện: dự đoán không được thêm vào lịch sử trò chuyện. Công tắc và mô hình đã chọn nằm trong `$DSH_HOME/storages/dsh-composer-plus/predict.json` (tệp chỉ chủ sở hữu truy cập được).
- **Hoàn thành khi gõ:** tắt cho đến khi bạn bật. Khi bật, mỗi lần bạn dừng gõ, phần Host gửi văn bản bạn đã gõ đến lúc đó cùng các tin nhắn của chính bạn trong cuộc trò chuyện và các câu trả lời dạng văn bản của tác tử (không có đầu ra công cụ, ngữ cảnh ẩn hay phần suy luận), tối đa khoảng 3.000 ký tự của cuộc trò chuyện, đến mô hình đã chọn trong **Hoàn thành khi gõ** (mặc định là mô hình của **Dự đoán tin nhắn tiếp theo**). Lần dừng gõ mới sẽ hủy yêu cầu trước đó. Không có gì được lưu vào cuộc trò chuyện. Công tắc nằm trong `$DSH_HOME/storages/dsh-composer-plus/complete.json` (tệp chỉ chủ sở hữu truy cập được).
- **Cải thiện prompt:** không có gì chạy cho đến khi bạn nhấp vào đũa thần. Khi đó, phần Host gửi bản nháp của bạn, các tin nhắn của chính bạn trong cuộc trò chuyện và các câu trả lời dạng văn bản của tác tử (không có đầu ra công cụ, ngữ cảnh ẩn, phần suy luận hay tin nhắn đã bị hoàn tác; tối đa khoảng 6.000 ký tự, phần mới nhất), cùng bản tóm tắt dự án như **Ý tưởng tính năng** (với cùng quy tắc tệp: không có `.env*` hay tệp khóa, không có symlink trỏ ra ngoài thư mục, không có FIFO), các đường dẫn mà `git status` liệt kê là đã thay đổi và tối đa 30 đường dẫn được theo dõi hoặc chưa được theo dõi (không bị bỏ qua) có tên chứa từ trùng với bản nháp của bạn, đến mô hình đã chọn trong **Cải thiện prompt** (mặc định là mô hình của chính cuộc trò chuyện), dưới dạng một yêu cầu duy nhất. Ngoài bản tóm tắt đó, nội dung tệp không được gửi. Không có gì được ghi vào cuộc trò chuyện hay dự án: câu trả lời chỉ thay thế bản nháp của bạn trong khung soạn thảo, và bạn quyết định có gửi hay không. Mô hình đã chọn nằm trong `$DSH_HOME/storages/dsh-composer-plus/improve.json` (tệp chỉ chủ sở hữu truy cập được). Khi **Bộ nhớ dự án** bật (và không tắt cho cuộc trò chuyện này), cùng yêu cầu đó cũng chứa tối đa khoảng 4.000 ký tự ghi chú bộ nhớ của bạn (của dự án và chung): trước hết là các ghi chú có từ chung với bản nháp, sau đó là các ghi chú mới nhất. Ghi chú hoặc tin nhắn trông giống khóa, token hay mật khẩu bị loại ra, và không bao giờ đọc hoặc gửi nội dung trong thư mục tên `Gizli`.
- **Kiểm tra mục tiêu:** chỉ chạy khi tác tử đánh dấu một `/goal` là hoàn tất trong một vòng tự động (hoặc khi bạn nhấp **Chạy ngay**). Phần Host chạy lệnh kiểm thử trong thư mục của cuộc trò chuyện theo chế độ sandbox của cuộc trò chuyện (giống công cụ `bash` của chính dsh: cùng chính sách truy cập tệp; khi sandbox đó không khởi động được, bài kiểm thử không chạy và bước kiểm tra thất bại). Để tìm lệnh, phần Host chỉ đọc `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml` và `pytest.ini`, dưới dạng tệp thông thường bên trong thư mục (không có symlink trỏ ra ngoài thư mục, không có FIFO). Sau đó phần Host gửi mục tiêu, cuộc trò chuyện kể từ khi mục tiêu bắt đầu (tin nhắn của bạn, câu trả lời của tác tử, các lệnh gọi công cụ cắt còn 1.000 ký tự và 2.000 ký tự cuối của mỗi kết quả công cụ; không có phần suy luận, không có bước đã bị hoàn tác; tối đa khoảng 60.000 ký tự, phần mới nhất), `git status --short`, những gì đã thay đổi từ khi mục tiêu bắt đầu (tên các tệp đã thay đổi cùng số dòng, và các dòng mới trong tệp kiểm thử bỏ qua một bài kiểm thử) và phần cuối đầu ra kiểm thử đến mô hình đã chọn trong **Kiểm tra mục tiêu** (mặc định là mô hình của chính cuộc trò chuyện), dưới dạng một yêu cầu duy nhất không có công cụ. Đầu ra công cụ có thể chứa những gì tác tử đã đọc, nên yêu cầu này có thể chứa một phần tệp của bạn, giống như chính cuộc trò chuyện. Không có gì được ghi vào cuộc trò chuyện hay dự án. Lệnh kiểm thử của bạn, các giới hạn, kết quả gần nhất (kèm phần cuối đầu ra), các phần còn mở của hai lần hoàn tất bị từ chối gần nhất và mô hình đã chọn nằm trong `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` (tệp chỉ chủ sở hữu truy cập được, 500 cuộc trò chuyện mới nhất).
- **Tiếp tục trong cuộc trò chuyện mới:** không có gì chạy cho đến khi bạn nhấp. Sau đó phần Host gửi cuộc trò chuyện (như Kiểm tra mục tiêu đọc: không có phần suy luận, không có bước đã bị hoàn tác) đến mô hình của chính cuộc trò chuyện và hiện ghi chú bàn giao; chỉ **Bắt đầu cuộc trò chuyện mới** mới tạo cuộc trò chuyện mới. Không có gì được ghi vào dự án.
- **Phân tích ngữ cảnh:** phần Host chỉ đọc nhật ký cuộc trò chuyện; không gọi mô hình, không đọc tệp dự án.
- **Bảng tác vụ:** bảng hiện các cuộc trò chuyện của chính dsh từ các danh sách của chính dsh trong cửa sổ này; bảng không thêm dữ liệu trò chuyện riêng nào. **Tác vụ mới** mở cuộc trò chuyện mới của chính dsh, và bạn viết tin nhắn đầu tiên trong khung soạn thảo của dsh, nên phê duyệt, sandbox và mô hình của cuộc trò chuyện áp dụng như bình thường. Phần Host giữ tin nhắn đầu tiên của cuộc trò chuyện đó làm prompt của thẻ và gửi nó (4.000 ký tự đầu tiên, không gì khác) đến mô hình của cuộc trò chuyện đó trong thêm một yêu cầu, không có công cụ, để lấy tối đa 3 nhãn. Prompt, nhãn và thời điểm bắt đầu của mỗi tác vụ được lưu trong `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` (tệp chỉ chủ sở hữu truy cập được, 2.000 mục mới nhất), cùng với ID của các cuộc trò chuyện mà bạn đã gỡ khỏi bảng bằng **×** hoặc **Gỡ tất cả** (5.000 mục mới nhất); công tắc nằm trong `board-switch.json` bên cạnh. Không có gì được ghi vào thư mục dự án. **Trả lời** gửi câu trả lời của bạn đến yêu cầu đang chờ của chính dsh, giống như thẻ của chính cuộc trò chuyện. Danh sách tác vụ cũ của các phiên bản trước (`board.json`) vẫn nằm trên đĩa như cũ và không được đọc. **Tiến độ khi di chuột** đọc nhật ký của cuộc trò chuyện trên máy Mac này. Với **Nhanh (không dùng AI)** (mặc định), không có gì được gửi đi. Với **Tóm tắt bằng AI**, trong lúc hộp tiến độ của một thẻ đang chạy hiện ra (hoặc trong lúc bảng của Tether đang mở, cho tối đa 8 thẻ đang chạy), phần Host gửi phần mới nhất của cuộc trò chuyện đó (tối đa khoảng 6.000 ký tự: tin nhắn của bạn, câu trả lời dạng văn bản của tác tử, các lệnh gọi công cụ và phần cuối kết quả của chúng; không có phần suy luận hay tin nhắn đã bị hoàn tác) đến mô hình của cuộc trò chuyện, trong một yêu cầu không dùng công cụ. Phần Host chỉ gửi lại sau khi cuộc trò chuyện có bước mới, tối đa một lần mỗi 20 giây cho mỗi cuộc trò chuyện. Ghi chú chỉ được giữ trong bộ nhớ; thiết lập nằm trong `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` (tệp chỉ chủ sở hữu truy cập được).
- **Trợ lý:** cuộc trò chuyện trợ lý là một cuộc trò chuyện dsh bình thường trong `~/Assistant`; các lệnh gọi mô hình của nó đi đến mô hình mặc định của dsh như mọi cuộc trò chuyện khác. Các công cụ của nó đọc nhật ký các cuộc trò chuyện khác của bạn trên máy Mac này (tiêu đề, dự án, trạng thái và, với chat_read, các tin nhắn mới nhất) và chỉ đưa chúng cho mô hình đó khi mô hình gọi một công cụ. Gửi tin nhắn đến cuộc trò chuyện, bắt đầu, dừng và lưu trữ cuộc trò chuyện đều chờ bạn phê duyệt. Có hai ngoại lệ. **Tự động kiểm tra hàng đợi** (mặc định bật) bắt đầu cuộc trò chuyện cho một tác vụ trong hàng đợi mà không có thẻ phê duyệt của Composer Plus; các phê duyệt của chính dsh vẫn áp dụng, và tác vụ trông giống như triển khai lên môi trường thật không bắt đầu theo cách này. Khi cuộc trò chuyện trợ lý dùng chế độ truy cập Đánh giá tự động của dsh, Đánh giá tự động quyết định thay cho thẻ này. Hàng đợi nằm trong `assistant-auto-queue.json` (tệp chỉ chủ sở hữu truy cập được). ID cuộc trò chuyện được lưu trong `$DSH_HOME/storages/dsh-composer-plus/assistant.json` và công tắc trong `assistant-switch.json` (tệp chỉ chủ sở hữu truy cập được). Lời nhắc và tự động hóa là các tác vụ theo lịch của chính dsh. Không có gì rời khỏi máy Mac này ngoài các yêu cầu mô hình và các lần tìm kiếm web mà cuộc trò chuyện thực hiện. Các công tắc biến trợ lý thành bot lưu trạng thái trong `assistant-free.json` và `assistant-notify.json` (tệp chỉ chủ sở hữu truy cập được). **Trợ lý báo tin từ các cuộc trò chuyện** đưa một dòng ngắn về một cuộc trò chuyện khác (tiêu đề, dự án và tối đa 300 ký tự của câu trả lời hoặc lỗi cuối cùng) vào cuộc trò chuyện trợ lý, nên văn bản đó cũng được gửi đến mô hình của trợ lý; tin đang chờ chỉ nằm trong RAM.
- **Bộ nhớ ảo Damon:** mặc định bật. Tính năng này cần Python 3 với gói `corvidkv` và không làm gì nếu thiếu chúng. Phần Host giữ một bản sao của cuộc trò chuyện trợ lý trong kho lưu trữ cục bộ, `$DSH_HOME/storages/dsh-composer-plus/corvid/`: tin nhắn của bạn và các câu trả lời (mỗi mục tối đa 1.200 ký tự) và kết quả công cụ (mỗi mục tối đa 600 ký tự), nên kho này riêng tư như chính cuộc trò chuyện đó. Lần chạy đầu tiên lấy 6.000 sự kiện mới nhất; sau đó, các sự kiện mới được thêm mỗi phút một lần. Tin nhắn mà bạn hoàn tác sau khi sao chép không được gửi đến mô hình, và lần chạy tiếp theo (mỗi phút một lần) xóa tin nhắn đó khỏi kho. Trong một lượt của cuộc trò chuyện trợ lý, tối đa 3 đoạn cũ hơn (tổng cộng tối đa 3.000 ký tự) được gửi đến mô hình của cuộc trò chuyện đó dưới dạng ghi chú ẩn. Công tắc nằm trong `corvid-switch.json` bên cạnh kho. Khi bạn tắt, việc sao chép và các ghi chú dừng ngay, còn kho vẫn ở trên đĩa.
- **Trình theo dõi và Công việc lưu lâu dài:** mặc định bật, nhưng không làm gì cho đến khi bạn thêm một quy tắc. Với nguồn GitHub (các lần chạy workflow, issue, bình luận pull request), phần Host chạy GitHub CLI của chính bạn với các yêu cầu chỉ đọc (`gh api --method GET`) đến kho `origin` của dự án, bằng đăng nhập `gh` của bạn. Các nguồn cục bộ là nhánh `main` cục bộ, tệp `npm-audit.json` của dự án và các lần chạy `npm test` mà một cuộc trò chuyện đã hoàn tất; quy tắc không bao giờ khởi chạy kiểm thử. Quy tắc yêu cầu lập kế hoạch sẽ bắt đầu một cuộc trò chuyện mới, nên nó gọi mô hình của cuộc trò chuyện đó. Các quy tắc nằm trong `$DSH_HOME/storages/dsh-composer-plus/watchers.json` và các công việc nằm trong `jobs/` bên cạnh (tệp chỉ chủ sở hữu truy cập được).
- **Chẩn đoán:** mặc định bật. Bảng chỉ hiển thị siêu dữ liệu: tệp cài đặt nào của chính Composer Plus đang có, kích thước và quyền của chúng, trạng thái công tắc và số lượng. Bảng không hiển thị nội dung tệp, văn bản trò chuyện, bí mật hay đường dẫn tuyệt đối, và không gửi gì qua mạng. **Xuất JSON** lưu cùng báo cáo đó vào một tệp, chỉ khi bạn nhấp. Công tắc nằm trong `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json`.
- **Tệp được bảo vệ:** danh sách và công tắc nằm trong `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` (tệp chỉ chủ sở hữu truy cập được). Bước kiểm tra chỉ đọc đường dẫn của mỗi lệnh gọi công cụ tệp (và đường dẫn thật của nó), không bao giờ đọc tệp.
- **Lệnh bị chặn:** các quy tắc và công tắc nằm trong `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` (tệp chỉ chủ sở hữu truy cập được). Bước kiểm tra chỉ đọc văn bản lệnh của mỗi lệnh gọi `bash` và `pwsh`; nó không chạy gì và không gửi gì.
- **Nhập giá trị bí mật:** giá trị chỉ đi từ thẻ (hoặc từ Tether, qua gateway không ghi lại nội dung yêu cầu) đến Host trong yêu cầu trả lời. Host ghi nó vào `$DSH_HOME/storages/dsh-composer-plus/secrets/<tên ngẫu nhiên>` (thư mục 0700, tệp 0600); không có gì vào dự án, nhật ký trò chuyện hay kết quả công cụ. Host giữ giá trị trong bộ nhớ để thay nó bằng `[secret]` trong các kết quả công cụ sau đó của cuộc trò chuyện. Tệp và bản sao này bị xóa khi lượt của cuộc trò chuyện kết thúc và khi dsh khởi động. Công tắc nằm trong `secrets.json` bên cạnh. Một lệnh mà agent chạy với tệp có thể gửi giá trị đến nơi lệnh đó gửi: đó là mục đích của nó.
- **Bộ nhớ dự án:** bật theo mặc định, vì Trợ lý lưu ghi chú ở đây. Tắt trong **Cài đặt → Composer Plus**. Nếu bạn đã tắt, nó vẫn tắt. **Gợi ý bộ nhớ tự động** có thể lưu ghi chú sau khi một lượt hoàn tất. Ghi chú là các tệp Markdown trong `$DSH_HOME/storages/dsh-composer-plus/memory/` (chỉ chủ sở hữu đọc/ghi): `projects/<id>/` cho mỗi thư mục dự án (`<id>` là mã băm của đường dẫn thật của thư mục; `project.json` ghi tên thư mục), `global/`, `journal.jsonl` (mỗi thay đổi kèm dòng trước và sau) và `reviewed.json` (con trỏ xem xét cũ cho mỗi cuộc trò chuyện, nay không dùng nữa). Không có gì được ghi vào thư mục dự án. Ghi chú trông giống khóa, token, mật khẩu hoặc số giấy tờ tùy thân bị từ chối. Ghi chú của một dự án đi vào system prompt của mỗi cuộc trò chuyện mới trong thư mục đó, nên chúng tới mô hình cùng mọi yêu cầu của cuộc trò chuyện đó. Công tắc nằm trong `memory.json` ở cùng chỗ. **Mở bộ nhớ** không gửi gì cho đến khi bạn bấm **Xem trước thay đổi**; khi đó nó gửi các ghi chú đang hiển thị và văn bản của bạn tới mô hình mặc định của dsh, trong một yêu cầu không có công cụ. Các thay đổi chỉ được ghi khi **Áp dụng**, với `editor` trong nhật ký. Tether đọc và thay đổi ghi chú qua cùng một tuyến. **Lịch sử phiên bản bộ nhớ** (bật theo mặc định) giữ một bản sao các tệp bộ nhớ trước mỗi lần lưu trong `memory/history/` bên cạnh chúng (tệp chỉ chủ sở hữu, 50 bản mới nhất cho mỗi bộ nhớ); nó không gửi gì cho mô hình nào. **Xuất bộ nhớ ra AGENTS.md** không gửi gì cho mô hình nào và chỉ ghi khi bạn nhấp **Ghi AGENTS.md**: nó chỉ đọc và ghi `AGENTS.md` trong thư mục dự án của bộ nhớ đó (chỉ một tệp thường bên trong, không bao giờ qua liên kết tượng trưng dẫn ra ngoài), và chỉ thay đổi phần có đánh dấu. **Tìm ghi chú bộ nhớ đã lỗi thời** không gửi gì cho mô hình nào và không ghi gì: nó kiểm tra các đường dẫn trong thư mục dự án bằng realpath (không đọc tệp nào), chỉ đọc `package.json` như một tệp thường bên trong thư mục, và chạy một lần `git for-each-ref` ở đó. **Không dùng bộ nhớ trong cuộc trò chuyện này** lưu mỗi cuộc trò chuyện bạn tắt trong `memory-chats.json` bên cạnh (chỉ chủ sở hữu, 500 mới nhất); cuộc trò chuyện như vậy không gửi bộ nhớ nào cho mô hình. **Gợi ý bộ nhớ tự động** Mặc định bật. Bộ nhớ dự án phải đang bật. Sau mỗi lượt hoàn tất, chính mô hình của cuộc trò chuyện đọc các tin nhắn mới mà bạn đã viết và tự lưu tối đa 10 ghi chú lâu dài. Không có cửa sổ nào mở ra và không có câu hỏi nào. Mỗi ghi chú có liên kết đến cuộc trò chuyện và tin nhắn nguồn. Ghi chú mới trước hết ở trạng thái đang thử (**Đang thử** trong **Mở bộ nhớ**): nó không vào prompt của các cuộc trò chuyện sau hay vào `AGENTS.md`, nhưng tác tử tìm thấy nó bằng `memory_recall`. Nó trở thành lâu dài khi bạn nói lại cùng một điều trong cuộc trò chuyện khác hoặc vào ngày khác. Quy tắc cho sau này (ví dụ "từ giờ trở đi") là lâu dài ngay. Khi bạn nói rằng một ghi chú đang thử là sai, nó bị xóa. Dùng **Mở bộ nhớ** để xem, sửa hoặc xóa ghi chú. Tắt tính năng này trong Cài đặt → Composer Plus. Chỉ đọc các tin nhắn mới mà bạn đã viết trong cuộc trò chuyện chính. Một lần kiểm tra Python nhỏ (`memory-candidates.py`) chọn các tin nhắn có thể chứa dữ kiện lâu dài. Không có Python 3 hoặc không có tin nhắn như vậy thì không gọi mô hình. Mô hình nhận các tin nhắn đó cùng ghi chú dự án và toàn cục trong một lần gọi không dùng công cụ. Tin nhắn có vẻ chứa khóa hoặc mật khẩu, lịch sử sao chép của một nhánh, tin nhắn đã thu hồi, phản hồi của tác tử và nhiệm vụ do Damon giao không được gửi.
- **Sao lưu:** không có gì rời khỏi máy của bạn. Tệp lưu trữ được ghi vào `~/.dsh/backups`, thư mục `backups` của thư mục home dsh (tệp chỉ chủ sở hữu truy cập được; tệp lưu trữ không chứa thư mục này). Thông tin bí mật không có trong tệp lưu trữ: các tệp thông tin xác thực (`.credentials.yaml`, `.env`), tệp khóa (`.pem`, `.key`, `.p12`, `.pfx`) và giá trị của các cài đặt token, secret, password và khóa API trong các tệp yml được che; bản thật của chúng nằm trong `composer-plus-vault/<archive>/` ở cùng thư mục (chỉ chủ sở hữu truy cập được), chỉ trên máy tính này. **Cho máy tính khác** không sao chép vault: hãy nhập lại các thông tin bí mật đó ở máy kia. Nhật ký trò chuyện, cài đặt và phần còn lại của thư mục home của dsh nằm nguyên trong tệp lưu trữ: hãy giữ thư mục này riêng tư, như chính `$DSH_HOME`. Quá trình sao lưu đọc tệp bằng `O_NOFOLLOW | O_NONBLOCK`; symlink được lưu dưới dạng liên kết (không bao giờ đi theo), còn FIFO hoặc thiết bị bị bỏ qua. Công tắc và cài đặt của sao lưu tự động nằm trong `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json`, công tắc của bảng điều khiển cứu hộ nằm trong `rescue-console.json`, và trong lúc dsh chạy, `running/host-<pid>.json` cho biết từng tiến trình dsh (bảng điều khiển cứu hộ đọc các tệp này để từ chối khôi phục).
- **Bảng điều khiển cứu hộ:** một menu trong terminal; nó không mở cổng mạng nào. Khi khôi phục, nó chỉ ghi vào một thư mục mới bên cạnh thư mục home của dsh (tệp được ghi với `O_EXCL | O_NOFOLLOW`, symlink được tạo sau cùng và không bao giờ đi theo) và từ chối tệp lưu trữ có tên không an toàn (`..`, đường dẫn tuyệt đối), thiết bị hoặc FIFO, nhiều hơn một thư mục cấp cao nhất hoặc một mục nằm dưới liên kết.

## Khắc phục sự cố

- **Không có thông báo trên macOS:** Cài đặt hệ thống → Thông báo → DeepSeek Harness → cho phép. Chọn Cảnh báo để thông báo ở lại trên màn hình.
- **▶, tay nắm hàng đợi, trạng thái dự án, tùy chọn dự án gần đây, Thu gọn tất cả dự án, Sao chép đường dẫn, ô tìm dự án, dự đoán tin nhắn tiếp theo, phần hoàn thành khi gõ, Cho phép trong cuộc trò chuyện này hoặc menu chuột phải biến mất sau khi cập nhật dsh:** các phần này gắn vào HTML hiện tại của dsh vì dsh chưa có vị trí dành cho chúng. Nếu dsh thay đổi markup đó, các phần này tự ẩn; không có gì khác bị hỏng. Vui lòng mở một [issue](https://github.com/furkancak1r/dsh-composer-plus/issues).
- **"Cập nhật thất bại" hoặc "không được cài từ npm":** bản sao được liên kết từ thư mục cục bộ hoặc đã đổi tên không thể tự cập nhật; hãy cài lại `dsh-composer-plus` từ Cài đặt → Plugin. Trong các trường hợp khác, thông báo hiện dòng đầu tiên của lỗi pnpm; **Kiểm tra cập nhật** sẽ thử lại.
- **Kết nối di động báo "Cổng kết nối cho điện thoại không chạy":** "no IPv4 address on en0" nghĩa là máy Mac này không có địa chỉ Wi-Fi/Ethernet; "EADDRINUSE" nghĩa là một dsh khác (hoặc một ứng dụng khác) đang dùng cổng 19390 hoặc 19391. Mỗi lúc chỉ một dsh có thể chạy Kết nối di động.
- **Kết nối di động, Tiếp tục sau khi khởi động lại hoặc Tìm trong nội dung báo "Khởi động lại dsh":** plugin đã được cập nhật trong lúc dsh đang chạy (hoặc, với Tìm trong nội dung, bạn đã đổi công tắc); trạng thái mới được tải sau khi khởi động lại.
- **Tìm kiếm chỉ tìm thấy tiêu đề:** Tìm trong nội dung đang tắt, dsh chưa khởi động lại kể từ khi bạn bật tính năng hoặc cài plugin, hoặc từ đó chỉ có trong đầu ra của công cụ (xem [Giới hạn](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/vi.md)).
- **Tin nhắn của tôi không có nút ↶:** Hoàn tác lượt đang tắt, cuộc trò chuyện là cuộc trò chuyện subagent, hoặc dsh-rewind-plugin đã được cài (hãy dùng nút ↶ của plugin đó). Sau khi cập nhật, hãy khởi động lại dsh.
- **Cuộc trò chuyện và tệp bị mờ:** dự án không phải repository git, không có snapshot từ trước tin nhắn đó (tin nhắn cũ hơn plugin, hoặc một trong 50 snapshot mới nhất đã thay thế snapshot đó), hoặc không có tệp nào thay đổi.
- **Thao tác xóa báo rằng một dsh khác đang mở cuộc trò chuyện này:** một dsh thứ hai dùng cùng thư mục home của dsh đang giữ khóa của cuộc trò chuyện. Hãy đóng cửa sổ đó hoặc dsh đó, rồi xóa lại. Trong lúc đó, cuộc trò chuyện vẫn ở trạng thái đã lưu trữ.
- **iPhone không kết nối được sau khi tôi bật "Tailscale only":** Tailscale phải được bật trên cả máy Mac và iPhone. Bảng Kết nối di động sẽ cảnh báo khi Tailscale đang tắt trên máy Mac. Nhật ký truy cập hiện từng lần thử bị từ chối kèm lý do.
- **Một cuộc trò chuyện không tiếp tục sau khi khởi động lại:** Tiếp tục sau khi khởi động lại đang tắt khi dsh thoát, bạn đã tự dừng lượt đó, lượt đã kết thúc (xong hoặc thất bại), cuộc trò chuyện đã được lưu trữ, hoặc có hơn 20 cuộc trò chuyện đang chạy (20 cuộc trò chuyện mới nhất sẽ tiếp tục).
- **Hàng đợi trống sau khi khởi động lại:** chính dsh xóa hàng đợi khi thoát. Tiếp tục sau khi khởi động lại chỉ đặt lại hàng đợi trong cuộc trò chuyện mà nó tiếp tục; ở các cuộc trò chuyện khác, hãy gửi lại tin nhắn. Tin nhắn bạn xóa ngay trước khi thoát có thể quay lại: hãy xóa lại.
- **Mở issue trên GitHub báo "gh could not open the issue":** thông báo này là dòng đầu tiên của chính `gh`. Chạy `gh auth status` trong terminal và đăng nhập bằng `gh auth login`; thư mục của cuộc trò chuyện phải có một remote GitHub (`git remote -v`). "not installed or not on the PATH of dsh" nghĩa là dsh không tìm thấy `gh`: hãy cài nó, hoặc khởi động dsh từ một terminal mà ở đó `gh` hoạt động.
- **Báo cáo issue báo "gh could not open the issue":** thông báo này là dòng đầu tiên của chính `gh`. Chạy `gh auth status` trong terminal và đăng nhập bằng `gh auth login`. Hoặc nhấp **Mở trên GitHub thay vào đó**: trang issue mới của chính GitHub mở ra với bản nháp đã điền sẵn, và bạn gửi issue ở đó.
- **Dòng cuộc trò chuyện không có nhãn branch:** thanh bên không ở chế độ xem “Trong một danh sách” (trong “Không gian làm việc” và “Cây không gian làm việc”, không dòng cuộc trò chuyện nào hiển thị nhãn), cuộc trò chuyện chưa có lượt nào kể từ khi bạn cài phiên bản này, thư mục của nó không phải repository git, hoặc **Branch Git trên dòng cuộc trò chuyện** đang tắt. Sau khi cập nhật, hãy khởi động lại dsh (phần Host ghi lại branch).
- **Kiểm tra mục tiêu báo bài kiểm thử thoát với mã 127 hoặc "not found":** dsh khởi động từ Finder hoặc Dock có thể có PATH ngắn hơn terminal của bạn, nên không tìm thấy `npm`, `pnpm` hoặc `cargo`. Hãy khởi động dsh từ terminal, hoặc đặt lệnh kiểm thử của riêng bạn với đường dẫn đầy đủ trong **Kiểm tra mục tiêu** → **Sửa**. **Chạy ngay** hiện kết quả ngay lập tức.
- **Mục tiêu không đóng và tác tử tiếp tục làm việc:** **Kiểm tra mục tiêu** đã tìm thấy một bài kiểm thử thất bại hoặc phần việc còn thiếu; dòng bên dưới mục tiêu cho biết lý do (di chuột lên kết quả để xem chi tiết). Hãy sửa nguyên nhân hoặc lệnh kiểm thử, hoặc tự hoàn tất mục tiêu bằng `/goal` hoặc thanh mục tiêu (việc này không được kiểm tra).
- **Cài đặt thất bại ngay sau một bản phát hành:** thêm số phiên bản (`dsh-composer-plus@1.59.0`), xem ghi chú cài đặt ở trên.
- **Sao lưu ngay báo "Một thao tác sao lưu khác đang chạy":** một thao tác đang chạy trong cửa sổ dsh khác hoặc trong bảng điều khiển cứu hộ (chúng dùng chung tệp khóa `.composer-plus.lock` trong thư mục sao lưu). Hãy chờ thao tác đó xong. Nếu không có thao tác nào đang chạy, khóa của tiến trình đã đóng sẽ được tiếp quản ở lần nhấp tiếp theo.
- **Bảng điều khiển cứu hộ báo "dsh is running":** trước tiên hãy thoát dsh. Nếu dsh thật sự đã đóng, tệp được nêu trong thông báo là phần còn sót lại sau một sự cố: hãy xóa tệp đó rồi thử lại.
- **Sau khi khôi phục, dsh không khởi động hoặc thiếu một plugin:** cần cài lại các gói plugin của profile. Bảng điều khiển cứu hộ đề nghị việc này sau khi khôi phục; hoặc chạy `pnpm install` trong từng thư mục dưới `$DSH_HOME/profiles/` mà nó liệt kê. Các thông tin bí mật không có trong vault (máy tính khác) phải được nhập lại: bảng điều khiển liệt kê chúng.

- **Tiếp tục mục tiêu** chỉ kích hoạt lại mục tiêu khi vòng của nó kết thúc, mục tiêu vẫn đang hoạt động và không có lượt nào đang chạy; các vòng không tạo sự kiện mới sẽ dừng sau vài lần thử. Mặc định bật và được Host lưu trong goal-continue.json.

## Giới hạn

Các giới hạn đã biết của từng tính năng nằm ở một trang riêng: [Giới hạn](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/vi.md).

## Câu hỏi thường gặp

### Vì sao worktree vẫn còn sau khi hợp nhất?

**Dọn worktree đã hợp nhất** — Mặc định tắt. Chỉ tự động gỡ worktree sạch và nhánh cục bộ nếu Composer Plus tạo cả hai sau khi bật, nhánh có commit mới và sau đó commit cuối nằm trong lịch sử của main đang được chọn. Bản sao khôi phục vẫn còn trên máy. Gộp bằng squash có thể khiến commit cuối không nằm trong lịch sử main. Worktree đang dùng, có tệp cục bộ hoặc không rõ nguồn gốc cũng có thể bị bỏ qua. Không đổi nhánh từ xa hay quyền shell và không gọi mô hình.

### Vì sao công việc bị chặn sau khi khởi động lại?

Nếu không xác định được hành động đã có hiệu lực hay chưa, dsh sẽ chặn việc lặp lại. Hãy kiểm tra lịch sử và cuộc trò chuyện hoặc tác vụ đích. Tạo tác vụ yêu cầu bật PDOS và đúng một dự án có cùng thư mục gốc. Bật công việc lưu lâu dài không cấp phép cho yêu cầu mới gửi tới mô hình.

### Vì sao dsh không mở ngay khi bật tự khởi chạy?

Thay đổi có hiệu lực vào lần đăng nhập tiếp theo. Không có phiên bản thứ hai nào được mở ngay.

### Vì sao trình theo dõi bỏ qua hành động?

Kiểm tra giờ yên tĩnh, khung giờ hoạt động và hạn mức còn lại. Cùng không gian làm việc, nguồn, khóa và sự kiện chỉ được tính một lần kể cả khi hành động thất bại. Tác vụ yêu cầu bật PDOS và đúng một dự án có cùng thư mục gốc. Chỉ yêu cầu đề xuất kế hoạch ở chế độ chỉ đọc sau khi `/plan` thành công trong cuộc trò chuyện mới.

**Vì sao bảng Damon thiếu một mục cũ?** Chọn Tất cả dự án để xem các mục cũ chưa gắn với dự án và xử lý các yêu cầu phê duyệt chung. Bảng và Damon dùng chung lựa chọn dự án. Nếu dự án đã chọn bị xóa, bảng vẫn trống và bạn không thể tạo nhiệm vụ cho đến khi tự chọn dự án khác hoặc Tất cả dự án. Hôm nay theo lựa chọn trên bảng. Chọn Tất cả dự án để xem các nhiệm vụ chưa rõ thuộc dự án nào.

### Vì sao PDOS chặn lần thử lại?

Nếu chưa rõ yêu cầu đã đến chưa, hãy kiểm tra cuộc trò chuyện liên kết. Có thể yêu cầu đã đến. Cần có kiểm tra thất bại ở lần chạy gần nhất và tác nhân phải ngừng chạy mới có thể thử lại. Từ mức tự chủ 3, PDOS kiểm tra ngay các tác vụ sẵn sàng, bỏ qua mục bị chặn và có thể tự động khởi chạy song song hai tác vụ trong các thư mục độc lập. Các tác vụ trong cùng thư mục hoặc thư mục lồng nhau chạy lần lượt.

### Vì sao tác vụ vẫn trong hàng đợi?

Trên máy tính, hãy để Tự động kiểm tra hàng đợi ở trạng thái bật (mặc định), lọc theo dự án và để trống ô nhập. Trên thẻ đủ điều kiện được giao cho bạn, chọn “Giao cho trợ lý” rồi gửi nguyên bản nháp khi quyền hai phút còn hiệu lực. Cuộc trò chuyện dự án bắt đầu trực tiếp, không cần thêm lượt Damon hay phê duyệt lại để bắt đầu. Lệnh gõ tay và quyền dùng công cụ của mô hình không đổi. Cuộc trò chuyện giữ giới hạn chỉ đọc và yêu cầu phê duyệt (ask). Nếu quyền hết hạn hoặc yêu cầu thất bại, hãy kiểm tra tác vụ trước khi thử lại. Tether gửi bản nháp qua trò chuyện thông thường.

Khi bật, các mục mới đủ điều kiện của Damon tự vào hàng đợi mà không cần nhắc nhở; mỗi lô bắt đầu tối đa 8 tác vụ chính xác (chat_new với branch:true cho dự án, subagent cho mục chưa gán) và chỉ bỏ qua thẻ hỏi riêng của Composer Plus cho lời gọi chính xác được hàng đợi cho phép; mục giống triển khai trực tiếp bị loại và vẫn cần phê duyệt rõ ràng. Với dự án, gửi `Queue: [workspaceId] title` kèm ID không gian làm việc và tiêu đề chính xác. Nếu chưa gán dự án, dùng `Queue: title`. Nếu hai dự án có tác vụ trùng tiêu đề, hãy chỉ định không gian làm việc. Hệ thống bỏ qua kết quả không rõ ràng. Mỗi tác vụ đủ điều kiện được thử khởi chạy tối đa một lần. Quy trình phê duyệt của dsh vẫn áp dụng. Thử chạy không có nghĩa là hoàn tất. Dừng xem xét sẽ xóa hàng đợi nhưng không hoàn tác việc đã bắt đầu.

**Làm sao để thêm bảng Thay đổi / git diff vào DeepSeek Harness?** Cài `dsh-composer-plus`, rồi vào thanh bên phải → `+` → **Thay đổi**.

**dsh có thể đề xuất tính năng cho dự án của tôi, kiểu vuốt thẻ Tinder không?** Có: thanh bên phải → `+` → **Ý tưởng tính năng** → **Đề xuất tính năng**. Vuốt sang phải để bắt đầu một cuộc trò chuyện mới lập kế hoạch cho tính năng, nhấp **▶ Xây dựng ngay** để bắt đầu một cuộc trò chuyện xây dựng tính năng ngay mà không cần kế hoạch, vuốt sang trái để bỏ qua.

**Tìm kiếm trên thanh bên của dsh có tìm được cuộc trò chuyện theo một từ trong tin nhắn, không chỉ theo tiêu đề không?** Có, với **Tìm trong nội dung** (mặc định bật): khởi động lại dsh một lần sau khi cài plugin, rồi dùng kính lúp cạnh **Không gian làm việc**. Các cuộc trò chuyện khớp sẽ hiện đoạn văn quanh từ đó.

**Tôi có thể hoàn tác một lượt và sửa prompt, như trong OpenCode hoặc Claude Code không?** Có, với **Hoàn tác lượt**: nhấp **↶** trên tin nhắn, chọn **Cuộc trò chuyện và tệp**, sửa văn bản đã trở lại trong khung soạn thảo rồi gửi.

**Tôi có thể xóa cuộc trò chuyện thay vì lưu trữ không?** Có, với **Xóa cuộc trò chuyện**: **…** → **Xóa…**. Lịch sử được chuyển vào Thùng rác, nên bạn có thể khôi phục nếu lỡ tay.

**Làm sao để biết cuộc trò chuyện thuộc dự án nào?** Xem dòng bên dưới khung soạn thảo: với **Tên dự án trong khung soạn** (mặc định bật), dòng này bắt đầu bằng tên dự án. Di chuột lên để xem đường dẫn thư mục.

**Làm sao để có lịch sử tin nhắn bằng ↑/↓ trong khung soạn thảo của dsh?** Cài plugin này; trong khung soạn thảo trống, `↑` / `↓` duyệt qua các tin nhắn bạn đã gửi. Từ dsh 0.2.3 trở đi, dsh tự gọi lại các tin nhắn trước bằng `↑` / `↓`, nên ở đó **Lịch sử nhập** mặc định tắt. Chỉ bật nó trong **Cài đặt → Composer Plus** khi bạn muốn Composer Plus xử lý các phím này.

**Làm sao để tiếp tục một lượt dsh đã dừng hoặc thất bại mà không cần gõ "continue"?** Với plugin này, nút Gửi chuyển thành **▶** sau một lượt đã dừng, thất bại hoặc bị cắt ngang; một cú nhấp sẽ tiếp tục lượt đó.

**dsh có tiếp tục các cuộc trò chuyện đang chạy sau khi tôi thoát rồi mở lại không?** Không tự làm: dsh đánh dấu lượt như vậy là bị ngắt và chờ (mục tiêu cũng chờ `/goal resume`). **Cài đặt → Composer Plus → Tiếp tục sau khi khởi động lại** mặc định đang bật: khi đó, các cuộc trò chuyện đang làm việc lúc dsh thoát sẽ tự tiếp tục ở lần khởi động sau. Tắt mục này ở đó để dừng việc đó.

**Mô hình nào viết dự đoán?** Mô hình bạn chọn trong **Cài đặt → Composer Plus → Dự đoán tin nhắn tiếp theo → Mô hình**. Danh sách này là danh sách mô hình của chính dsh. **Mặc định của dsh** đi theo mô hình mặc định của dsh. Nếu dsh không còn liệt kê mô hình đã chọn, dự đoán dùng mô hình mặc định. **Hoàn thành khi gõ** có menu **Mô hình** riêng: **Giống dự đoán tin nhắn tiếp theo** (mặc định) đi theo mô hình của dự đoán; lựa chọn khác chỉ dùng cho phần hoàn thành. Nếu dsh không còn liệt kê mô hình đó, phần hoàn thành dùng mô hình của dự đoán.

**dsh có thể cải thiện prompt trước khi tôi gửi, giống nút Enhance prompt trong Roo Code hoặc Augment không?** Có, với **Cải thiện prompt** (mặc định bật): gõ một yêu cầu sơ bộ rồi nhấp vào đũa thần cạnh menu mô hình. Tính năng viết lại văn bản với cuộc trò chuyện này và dự án làm ngữ cảnh, bằng ngôn ngữ của bạn, và không gửi đi. `Cmd/Ctrl+Z` hoặc **Hoàn tác cải thiện** đưa văn bản của bạn trở lại. Chọn mô hình cho tính năng trong **Cài đặt → Composer Plus → Cải thiện prompt → Mô hình**.

**Có thể khiến tác tử thôi tự đánh dấu công việc của mình là đã xong, giống các vòng lặp xác minh trong loop engineering không?** Có, với **Kiểm tra mục tiêu** (mặc định bật): bắt đầu một mục tiêu bằng `/goal`. Khi tác tử nói mục tiêu đã hoàn tất, các bài kiểm thử của dự án chạy và một lần gọi mô hình độc lập đối chiếu mục tiêu với cuộc trò chuyện; nếu một trong hai không đạt, mục tiêu vẫn mở và tác tử đọc lý do. Đặt lệnh kiểm thử của riêng bạn, giới hạn thời gian hoặc giới hạn token bằng **Sửa** trong dòng **Kiểm tra mục tiêu** bên dưới mục tiêu.

**Tác tử có thể nhớ sở thích của tôi giữa các cuộc trò chuyện, như bộ nhớ của DS Bot không?** Bật theo mặc định (Trợ lý lưu ghi chú ở đây). Tắt trong **Cài đặt → Composer Plus**. Nếu bạn đã tắt, nó vẫn tắt. **Gợi ý bộ nhớ tự động** có thể lưu ghi chú sau khi một lượt hoàn tất. Cuộc trò chuyện mới đọc các ghi chú dự án đã lưu. Hãy bảo tác tử nhớ một điều, nó sẽ lưu ngay. Để xem hoặc thay đổi ghi chú, bấm **Mở bộ nhớ** ở cùng hàng và viết điều cần thay đổi.

**Tôi hoặc AI đã thay đổi sai bộ nhớ. Tôi có lấy lại được ghi chú cũ không?** Có, với **Lịch sử phiên bản bộ nhớ** (bật theo mặc định): trong **Mở bộ nhớ**, chọn dự án, rồi **Lịch sử**. Chọn phiên bản trước thay đổi để xem những gì quay lại, rồi **Khôi phục**.

**Tôi có thể chia sẻ bộ nhớ dự án với nhóm hoặc công cụ tác tử khác không?** Có, với **Xuất bộ nhớ ra AGENTS.md** (bật theo mặc định): trong **Mở bộ nhớ**, chọn dự án, rồi **Xuất ra AGENTS.md**. Kiểm tra diff, rồi **Ghi AGENTS.md**, và commit tệp.

**AI có thể gợi ý những gì nên giữ từ một cuộc trò chuyện dài không?** **Gợi ý bộ nhớ tự động** Mặc định bật. Bộ nhớ dự án phải đang bật. Sau mỗi lượt hoàn tất, chính mô hình của cuộc trò chuyện đọc các tin nhắn mới mà bạn đã viết và tự lưu tối đa 10 ghi chú lâu dài. Không có cửa sổ nào mở ra và không có câu hỏi nào. Mỗi ghi chú có liên kết đến cuộc trò chuyện và tin nhắn nguồn. Ghi chú mới trước hết ở trạng thái đang thử (**Đang thử** trong **Mở bộ nhớ**): nó không vào prompt của các cuộc trò chuyện sau hay vào `AGENTS.md`, nhưng tác tử tìm thấy nó bằng `memory_recall`. Nó trở thành lâu dài khi bạn nói lại cùng một điều trong cuộc trò chuyện khác hoặc vào ngày khác. Quy tắc cho sau này (ví dụ "từ giờ trở đi") là lâu dài ngay. Khi bạn nói rằng một ghi chú đang thử là sai, nó bị xóa. Dùng **Mở bộ nhớ** để xem, sửa hoặc xóa ghi chú. Tắt tính năng này trong Cài đặt → Composer Plus.

**Tôi có thể xem tất cả cuộc trò chuyện của mình dưới dạng bảng kanban và bắt đầu cuộc trò chuyện mới từ đó không?** Có, với **Bảng tác vụ** (mặc định bật): mở nó ở thanh bên trái. Mỗi cuộc trò chuyện là một thẻ trong **Đang làm**, **Đang duyệt** (đang chờ bạn) hoặc **Xong**. **Tác vụ mới** mở cuộc trò chuyện mới của dsh trong dự án, và bảng quay lại khi tin nhắn đầu tiên của bạn được gửi; nhấp **Trả lời** trên thẻ màu cam để trả lời mà không cần mở cuộc trò chuyện. **Gỡ tất cả** ở **Xong** hỏi trước rồi gỡ khỏi bảng các thẻ đã xong mà bạn đã đọc; **Hoàn tác** và **Đã gỡ (N)** đưa chúng trở lại, và các cuộc trò chuyện vẫn còn trong dsh.

**Tôi có thể có một cuộc trò chuyện trợ lý cá nhân nhắc việc cho tôi và quản lý các cuộc trò chuyện khác của tôi không?** Có, với **Trợ lý** (mặc định bật): nhấp Damon ở thanh bên trái. Trợ lý đặt lời nhắc bằng các tác vụ theo lịch của dsh, tìm kiếm trên web, liệt kê và đọc các cuộc trò chuyện của bạn, và chỉ gửi tin nhắn đến một cuộc trò chuyện hoặc bắt đầu, dừng hay lưu trữ một cuộc trò chuyện sau khi bạn phê duyệt. Có hai ngoại lệ: **Tự động kiểm tra hàng đợi** (mặc định bật) tự bắt đầu các tác vụ trong hàng đợi, và trong chế độ truy cập Đánh giá tự động của dsh, Đánh giá tự động quyết định. Hãy lưu hồ sơ của bạn trong bộ nhớ dự án của nó, chủ đề “profil”.

**Trợ lý có thể không nằm trong danh sách cuộc trò chuyện của tôi và làm việc như một bot không?** Có. **Trợ lý tách khỏi các cuộc trò chuyện** đưa cuộc trò chuyện của trợ lý ra khỏi danh sách ở thanh bên và hiển thị trạng thái của nó trên dòng Damon (màu cam khi đang chờ bạn). **Trợ lý chỉ hiện tin nhắn** ẩn các bước làm việc của nó. **Trợ lý luôn rảnh** khiến trợ lý giao mọi bước dài hơn cho một subagent chạy nền, nên nó trả lời ngay. **Trợ lý báo tin từ các cuộc trò chuyện** (mặc định bật, tốn token) khiến trợ lý báo cho bạn khi một cuộc trò chuyện khác xong, gặp lỗi hoặc đang chờ bạn. Tắt trong **Cài đặt → Composer Plus**. Mặc định (**Chỉ tự động hóa**), trợ lý chỉ báo về các lượt do tác vụ theo lịch bắt đầu (kể cả trong cuộc trò chuyện do bạn bắt đầu), sau mỗi lượt như vậy, giống như một tác tử con báo cáo; chọn **Mọi cuộc trò chuyện** trong **Báo tin về** để nghe về mọi cuộc trò chuyện.

**dsh có thể sao lưu các cuộc trò chuyện và cài đặt của tôi như dsh-backup không?** Có: **Cài đặt → Composer Plus → Sao lưu → Sao lưu ngay**. Nó ghi cùng định dạng tệp lưu trữ vào `~/.dsh/backups`. Hãy chuyển toàn bộ thư mục `~/Desktop/dsh-backups` (cùng thư mục `vault/` của nó, nơi dsh-backup giữ các thông tin bí mật) vào `~/.dsh/backups` khi dsh đang đóng, như [phần giới hạn của Sao lưu](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/vi.md) nêu: khi ấy các tệp lưu trữ của dsh-backup cũng hiện ra và khôi phục được. Sau đó hãy gỡ dsh-backup: nó lưu trữ toàn bộ thư mục home của dsh, nên các tệp lưu trữ của nó cũng sẽ chứa mọi tệp lưu trữ của Composer Plus. Bật **Tự động sao lưu** để sao lưu theo lịch.

**dsh không khởi động được nữa. Làm sao để khôi phục một bản sao lưu?** Mở thư mục sao lưu `~/.dsh/backups` (một thư mục ẩn: trong Finder, chọn Đi → Đi tới thư mục rồi gõ `~/.dsh/backups`; trên Windows, gõ `%USERPROFILE%\.dsh\backups` vào thanh địa chỉ của File Explorer) và nhấp đúp vào `Composer Plus Rescue.command` (Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`). Chọn `3) Restore a backup`, chọn một bản sao lưu rồi gõ `RESTORE`. Cách này chạy được mà không cần dsh.

**Làm sao để chuyển dsh sang máy tính mới?** Trên máy cũ: **Sao lưu** → **Cho máy tính khác** bên cạnh một bản sao lưu. Sao chép thư mục đó sang máy tính mới, cài dsh ở đó, thoát dsh, mở `Composer Plus Rescue` trong thư mục đã sao chép rồi khôi phục. Nhập lại các khóa API của bạn (chúng vẫn ở máy tính cũ).

**Một cuộc trò chuyện không mở được sau sự cố. Tôi có thể sửa không?** **Cài đặt → Composer Plus → Kiểm tra sức khỏe nhật ký phiên → Kiểm tra nhật ký phiên**. Cuộc trò chuyện bị hỏng được lấy lại từ bản sao lưu mới nhất bằng **Sửa từ bản sao lưu** (các tin nhắn sau bản sao lưu đó bị mất).

**Làm sao để sắp xếp lại tin nhắn trong hàng đợi của dsh?** Kéo tay nắm ⠿ trên tin nhắn trong hàng đợi, hoặc đặt tiêu điểm vào tay nắm rồi nhấn `↑` / `↓`.

**Làm sao để sửa lỗi gõ trong một tin nhắn trong hàng đợi?** Nhấp đúp vào tin nhắn trong hàng đợi, sửa văn bản rồi nhấn `Enter` (`Esc` để hủy). Tin nhắn giữ nguyên vị trí trong hàng đợi. Tại đó bạn cũng có thể xóa hình ảnh và tệp của tin nhắn, hoặc thêm mới.

**Làm sao để xóa cùng lúc mọi chấm chưa đọc của một dự án?** Thanh bên → nút **…** của dự án → **Đánh dấu tất cả là đã đọc**.

**Tôi có thể liên kết tới một tin nhắn trong cuộc trò chuyện dài không?** Có: di chuột lên tin nhắn và nhấp **🔗**. Gửi liên kết trong một cuộc trò chuyện: trên dsh 0.2.1 trở lên, nhấp vào liên kết sẽ mở cuộc trò chuyện tại tin nhắn đó.

**Tôi lỡ hoàn tác một lượt. Có lấy lại được không?** Có, bằng **Làm lại** phía trên khung soạn thảo, ngay sau khi hoàn tác: tính năng bắt đầu một cuộc trò chuyện mới từ ngay trước lúc hoàn tác với cùng các tin nhắn, và nếu đã hoàn tác bằng **Cuộc trò chuyện và tệp** thì tệp cũng được đưa trở lại.

**Cuộc trò chuyện nào đã thay đổi tệp này?** Thanh bên phải → **Thay đổi** → **…** của tệp → **Các cuộc trò chuyện đã thay đổi tệp này**. Nhấp một dòng để mở cuộc trò chuyện đó tại yêu cầu đã tạo ra thay đổi.

**Tôi có thể tìm trong một cuộc trò chuyện dài không?** Có: nhấn `Cmd+F` trên Mac (`Ctrl+F` trên Windows và Linux) trong cuộc trò chuyện. **Tìm trong cuộc trò chuyện** tô sáng mọi kết quả khớp và chuyển giữa chúng bằng `Enter` và `Shift+Enter`.

**Làm sao để chỉ xem các tệp mà một cuộc trò chuyện đã thay đổi?** Thanh bên phải → **Thay đổi** → **Cuộc trò chuyện này**. Nhấp **␣** để ẩn các thay đổi chỉ có khoảng trắng.

**Làm sao để ngăn tác tử chạy `npm publish` hoặc `git push --force`?** **Cài đặt → Composer Plus → Lệnh bị chặn**: nhập `npm publish`, chọn **chặn** hoặc **hỏi trước**, rồi nhấp **Thêm**. **chặn** từ chối lệnh và tác tử hỏi bạn; **hỏi trước** hiện thẻ phê duyệt mỗi lần. Tệp được bảo vệ áp dụng cho các công cụ tệp của tác tử; Lệnh bị chặn áp dụng cho các lệnh shell của tác tử.

**Tôi có thể cho tác tử biết lý do tôi từ chối một lệnh gọi công cụ không?** Có, với **Từ chối kèm ghi chú** (mặc định bật): nhấp **Từ chối kèm ghi chú…** trên thẻ phê duyệt, viết lý do hoặc việc cần làm thay vào đó, rồi nhấp **Từ chối**. Tác tử đọc lời từ chối và ghi chú của bạn trong cùng một lượt.

**Làm sao đưa mật khẩu hoặc token cho agent mà không viết vào cuộc trò chuyện?** Dùng **Nhập giá trị bí mật** (bật mặc định): nhờ agent dùng `request_secret`, hoặc đợi agent tự hỏi. Nhập giá trị vào thẻ trên hàng của công cụ và nhấp **Lưu**. Agent chỉ nhận đường dẫn của tệp chứa giá trị, và tệp bị xóa khi lượt kết thúc. Subagent, hoặc cuộc trò chuyện đang làm nhiệm vụ do Damon bắt đầu hay giao cho nó, không hiện thẻ: agent báo giá trị bí mật cần thiết cho agent cha, rồi agent cha hỏi bạn, hoặc cho Damon, rồi Damon hỏi bạn.

**Làm sao để trích dẫn cả tin nhắn hoặc một đoạn?** **Trích dẫn khi trả lời** Nút trích dẫn bên dưới tin nhắn của bạn hoặc câu trả lời cuối cùng của AI chèn toàn bộ văn bản tại con trỏ. Để trích một đoạn, chọn đoạn đó rồi nhấn Trích dẫn hoặc nhấp chuột phải và chọn Sao chép hoặc Trích dẫn.

**Tại sao con lăn cuộn danh sách thay vì thu phóng?** Cuộn danh sách dài để xem thêm thẻ. Để thu phóng, cuộn trên nền hoặc nhấn + và −.

**Làm sao chỉ cho tác tử đúng các dòng của một tệp?** Mở tệp trong thanh bên phải (**Tệp trong không gian làm việc**), chọn các dòng rồi nhấp **Trích dẫn** phía trên vùng chọn (**Trích dẫn từ bản xem trước tệp**, bật mặc định). Ô nhập nhận đường dẫn và số dòng (ví dụ `src/login.js:2-3`) cùng các dòng dưới dạng khối mã; hãy viết câu hỏi của bạn bên dưới.

**Tôi có thể hỏi điều gì đó khi tác tử đang làm việc mà không dừng nó không?** Nhập câu hỏi rồi nhấp **Hỏi trong trò chuyện phụ** trong ô nhập (**Trò chuyện phụ**, bật theo mặc định). Một bản sao chỉ đọc của cuộc trò chuyện trả lời trong khi cuộc trò chuyện vẫn tiếp tục. Trong trò chuyện phụ, **Mang về** đưa câu trả lời vào ô nhập của cuộc trò chuyện.

**Làm sao bảo tác tử cần đổi gì trong diff của nó?** Trong **Bảng thay đổi**, mở diff của tệp, nhấp **+** ở một dòng và viết ghi chú (**Ghi chú diff**, bật theo mặc định). Sau đó nhấp **Gửi vào ô nhập**: các ghi chú vào ô nhập cùng tệp, số dòng và các dòng.

**Làm sao để Đánh giá tự động thôi hỏi về cùng một công cụ trong một cuộc trò chuyện?** Nhấp **Cho phép trong cuộc trò chuyện này** trên thẻ phê duyệt. Quyền này chỉ áp dụng cho đúng công cụ đó trong cuộc trò chuyện đó, mặc định trong 1 giờ; thu hồi quyền từ nhãn ở phần đầu. Đổi thời gian trong **Cài đặt → Composer Plus → Cho phép trong cuộc trò chuyện này**.

**Tôi bị mất iPhone. Làm sao để chặn nó truy cập máy Mac của tôi?** Nhấp **Kết nối di động** ở góc dưới bên trái thanh bên, rồi nhấp **Remove** bên cạnh iPhone đó. Khóa của iPhone đó ngừng hoạt động ngay; nó chỉ có thể kết nối lại bằng một lần ghép nối mới mà bạn phê duyệt trên máy Mac.

**Làm sao để tiếp tục một cuộc trò chuyện của máy Mac kia trên máy Mac này?** Trên máy Mac kia, bật **Cài đặt → Composer Plus → Máy tính từ xa** và **Cho phép máy tính khác mở máy Mac này**, nhấp **Tạo liên kết ghép nối** và sao chép liên kết (gửi cho chính bạn, ví dụ bằng AirDrop hoặc Ghi chú). Trên máy Mac này, cũng bật **Máy tính từ xa**, chọn **Thêm máy tính…** trong bộ chọn ở thanh bên trái (bên dưới tên thương hiệu, phía trên **Phiên mới**), dán liên kết, nhập **Tên** và nhấp **Kết nối**. Sau đó nhấp **Phê duyệt** trên máy Mac kia. Từ đó trở đi, nhấp vào tên của máy tính đó trong bộ chọn: máy đó lấp đầy cửa sổ này. Nhấp **Máy Mac này** ở cùng vị trí để quay lại. Trong lúc đó, các cuộc trò chuyện của máy Mac này vẫn tiếp tục chạy.

**Có thể khóa Tether bằng Face ID không?** Có: trong Tether, bật "Settings → Privacy → Lock with Face ID". Sau đó, Tether yêu cầu Face ID (hoặc mật mã) khi mở và khi bạn quay lại ứng dụng.

**Làm sao để thanh bên của dsh chỉ hiện các dự án tôi dùng hôm nay?** Thanh bên → tùy chọn hiển thị (biểu tượng thanh trượt) → **Hoạt động trong 2 giờ qua**. Chọn lại tùy chọn này để hiện tất cả dự án.

**Làm sao để sao chép đường dẫn thư mục của dự án trong dsh?** Nhấp chuột phải vào dự án trên thanh bên → **Sao chép đường dẫn**.

**Làm sao để giữ một dự án ở trên cùng thanh bên của dsh?** Nhấp chuột phải vào dự án trên thanh bên → **Ghim dự án**. Mỗi dự án đã ghim hiển thị phía trên mọi dự án và nhóm chưa ghim (ở **Cây không gian làm việc**, dự án đã ghim trong một nhóm cũng đứng đầu trong nhóm, và bản sao ở trên cùng mang tên nhóm). **Bỏ ghim dự án** đưa dự án về vị trí cũ. Trong dsh 0.2.0 và 0.2.1, nhấp chuột phải hoặc nhấn Shift+F10 để mở menu Composer Plus. Từ 0.2.2, hãy dùng menu dự án của dsh (cũng có thể mở bằng nút …). Khi bật **Bảng trạng thái của Trợ lý**, bản sao ở đầu danh sách cũng có nút mở các cuộc trò chuyện của dự án.

**Làm sao để thu gọn tất cả dự án trên thanh bên của dsh cùng lúc?** Nhấp nút thu gọn cạnh tùy chọn hiển thị (biểu tượng thanh trượt). Nút hiện khi có ít nhất một dự án đang mở.

**Làm sao để nhận thông báo macOS / Windows khi một tác vụ dsh xong hoặc cần phê duyệt?** Giữ **Thông báo nền** ở trạng thái bật (mặc định) và cho phép DeepSeek Harness gửi thông báo trong cài đặt của hệ điều hành.

**dsh có thể tự mở cuộc trò chuyện đang hỏi tôi không?** Có, với **Mở cuộc trò chuyện đang chờ khi không hoạt động** (bật theo mặc định): khi một cuộc trò chuyện chờ câu trả lời, phê duyệt hoặc xem xét kế hoạch và bạn không dùng dsh trong 30 giây, dsh sẽ mở nó. Cuộc trò chuyện đã hoàn tất một lượt mà bạn chưa đọc (chấm xanh) cũng mở theo cách đó, sau các cuộc chấm cam. Khi bạn đang gõ, cuộn hoặc di chuột, tính năng sẽ chờ.

**Tôi có thể chuyển thẳng đến cuộc trò chuyện tiếp theo đang chờ tôi không?** Có, với **Cuộc trò chuyện đang chờ tiếp theo** (bật mặc định): nhấn `Cmd+Shift+E` (`Ctrl+Shift+E` trên Windows và Linux) hoặc nhấp vào nút có số ở đầu thanh bên. Các cuộc đặt câu hỏi hoặc chờ phê duyệt đứng trước, sau đó là các cuộc đã xong một lượt mà bạn chưa đọc.

**Tôi có thể trả lời các lựa chọn của tác tử chỉ bằng một cú nhấp không?** Có, với **Nút lựa chọn** (bật mặc định): khi một câu trả lời kết thúc bằng danh sách "Lựa chọn", hãy nhấp vào một nút bên dưới. Nút sẽ gửi "Option N: …" làm tin nhắn của bạn. Trên thẻ câu hỏi của tác tử, nhấn 1–9.

**Tôi có thể gửi câu phê duyệt của tác tử mà không cần gõ không?** Có, với **Nút Phê duyệt** (bật mặc định): khi tác tử cần một phê duyệt bằng văn bản, tác tử viết câu đó trong một khối `onay`. Nhấp **Phê duyệt** bên dưới câu trả lời: đúng câu đó được gửi làm tin nhắn của bạn, để Đánh giá tự động thấy nó là của bạn. Một câu trả lời có tối đa năm khối `onay`. Khi có hai câu an toàn trở lên, mỗi câu là một ô chọn, ban đầu tất cả được chọn; một cú nhấp chỉ gửi các câu được chọn trong một tin nhắn, mỗi câu có dòng `onay-jetonu` riêng. Toàn bộ tin nhắn, kể cả token, dài tối đa 500 ký tự. Không chọn ô nào, lựa chọn không hợp lệ hoặc vượt giới hạn này thì tắt gửi kèm ghi chú ngắn nêu lý do. Một khối an toàn duy nhất giữ nút cũ. Triển khai trực tiếp, cơ sở dữ liệu thật hoặc ghi SAP, phát hành hoặc xuất bản, xóa bỏ, và tin nhắn cho một người vẫn giữ khối và nút riêng. Quy tắc nhóm dựa trên từ vựng và cố ý bao quát rộng, nên một câu còn nghi ngờ cũng đứng riêng. Hạn chế: trình đọc token cục bộ của Đánh giá tự động chỉ chấp nhận một dòng token trong tin nhắn do người gõ; token được tạo không đến từ tin nhắn do người gõ, vì vậy việc người đánh giá chấp nhận chưa được xác minh và có thể có `NOT FOUND`.

**Làm sao để chuyển giao diện DeepSeek Harness sang tiếng Thổ Nhĩ Kỳ, tiếng Tây Ban Nha, tiếng Nhật…?** Cài đặt → Composer Plus → **Ngôn ngữ ứng dụng**.

**Làm sao để dùng dsh từ iPhone?** Build ứng dụng Tether từ `tether/ios` (Xcode), bật **Cài đặt → Composer Plus → Kết nối di động (iPhone)**, nhấp **Kết nối di động** ở góc dưới bên trái, quét mã QR (bằng Camera của iPhone hoặc **Scan code** trong Tether), chạm vào **Connect** và nhấp **Approve**. Khi ở xa nhà, hãy dùng Tailscale trên cả hai thiết bị.

**Làm sao để Phiên mới luôn mở trong cùng một dự án?** Cài đặt → Composer Plus → **Không gian làm việc mặc định cho Phiên mới** → **Mở Phiên mới trong** → chọn dự án. Nút `+` cạnh dự án khác vẫn mở dự án đó.

**Làm sao để làm nhiều tính năng của một dự án cùng lúc, mỗi tính năng trên branch riêng?** Dùng **Branch riêng cho từng cuộc trò chuyện**: trên màn hình cuộc trò chuyện mới, nút branch mặc định hiển thị **Branch mới**: gửi tin nhắn đầu tiên. Mỗi cuộc trò chuyện có branch và thư mục worktree riêng, kèm `.env` và `node_modules` của bạn khi `.worktreeinclude` liệt kê chúng. Phần đầu của cuộc trò chuyện cho biết bạn đang ở branch nào.

**Thanh bên có thể hiển thị từng branch của một dự án và chuyển cuộc trò chuyện của tôi khi agent tạo branch không?** Có, với **Branch trong cây không gian làm việc** (tắt theo mặc định): bật nó trong Cài đặt → Composer Plus, rồi chọn **Tùy chọn hiển thị** → **Cây không gian làm việc** của dsh. Mỗi branch có worktree trong `<project>/.worktrees/` hiển thị bên trong dự án của nó. Khi bạn bảo agent trong thư mục dự án tạo một branch và làm việc ở đó, và thư mục không có thay đổi chưa commit, cuộc trò chuyện tự chuyển sang branch. Xóa thư mục của branch thì nó rời danh sách; các cuộc trò chuyện của nó chuyển sang **Chưa nhóm**.

**Tôi có thể gửi ảnh từ iPhone không?** Có. Trong một cuộc trò chuyện Tether, chạm vào **+** bên cạnh ô tin nhắn → Camera, Photos (tối đa 4) hoặc Paste image. Ảnh được gửi tới cuộc trò chuyện trên Mac dưới dạng tệp đính kèm của tin nhắn, nên mô hình nhìn thấy chúng.

**dsh có thể chạy lệnh tiếp theo mà không hỏi lại mô hình không?** Có, với **Các bước đã lên kế hoạch** (mặc định bật): hãy tắt trong Cài đặt → Composer Plus. Khi đó mô hình có thể lên kế hoạch cho các lệnh tiếp theo kèm điều kiện, ví dụ “chạy kiểm thử khi bản dựng thành công”, và Composer Plus chạy một bước mà không gọi lại mô hình khi kết quả đáp ứng điều kiện. Phê duyệt và sandbox vẫn giữ nguyên.

**Tác tử có thể hỏi một mô hình mạnh hơn giữa chừng khi làm việc không?** Có, với **Mô hình cố vấn** (mặc định tắt): hãy bật trong Cài đặt → Composer Plus và chọn **Mô hình** của nó. Khi đó tác tử có thể gọi công cụ `advisor` tại một điểm quyết định khó; mô hình bạn đã chọn đọc cuộc trò chuyện và trả lời ngay trong cùng lượt. Mỗi cuộc trò chuyện chỉ có một số lần dùng nhỏ (mặc định 3).

**Skill tiếng Thổ Nhĩ Kỳ đến từ đâu, và tôi có thể gỡ nó không?** Từ [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill) trên GitHub (MIT). Composer Plus chỉ cài nó khi **Ngôn ngữ ứng dụng** là Türkçe, chỉ giữ các tệp Markdown và không chạy tập lệnh nào của nó. Để gỡ, hãy tắt **Gói skill tiếng Thổ Nhĩ Kỳ** trong Cài đặt → Composer Plus: skill và bản sao đã tải bị xóa ngay.

**Làm sao để báo lỗi hoặc yêu cầu tính năng trong Composer Plus?** Cài đặt → Composer Plus → **Báo cáo issue…** (hoặc menu **…** của một cuộc trò chuyện → **Báo cáo issue về Composer Plus…**). Chọn một loại, mô tả bằng ngôn ngữ của bạn và nhấp **Viết bản nháp**. Kiểm tra bản nháp tiếng Anh, rồi nhấp **Mở issue**.

**Làm sao để tác tử dọn dẹp một codebase lộn xộn?** Nhập `/untangle-codebase` trong một cuộc trò chuyện (**Gỡ rối codebase**, mặc định bật), có thể kèm một phần, ví dụ `/untangle-codebase src/api`. Trước tiên tác tử liệt kê mã sao chép, liên kết ẩn, lớp bọc thừa, mã chết và các trường hợp đặc biệt, rồi sửa chúng như một mục tiêu và kiểm tra lại bằng các tác tử con. Hãy khởi động nó trong một cuộc trò chuyện của **Branch riêng cho từng cuộc trò chuyện** để công việc nằm trên branch riêng.

**Plugin có hoạt động với ứng dụng desktop không?** Có: Cài đặt → Plugin → **Thêm plugin** → `dsh-composer-plus`. Đã kiểm thử trên dsh 0.2.2-rc.5, 0.2.3-alpha.2, 0.2.3-alpha.3, 0.3.0-rc.2, 0.3.0-rc.5 và 0.4.0-alpha.1 (web). Ứng dụng desktop chưa được kiểm thử trên phiên bản này.

**Composer Plus có kiểm tra tệp hướng dẫn của dự án tôi không?** Có, bằng **Kiểm tra tệp hướng dẫn** (mặc định tắt). Hãy bật trong **Cài đặt → Composer Plus** rồi chọn một dự án. Tính năng đọc các tệp gốc `AGENTS.md`, `CLAUDE.md`, `AGENTS.local.md` và `CLAUDE.local.md` mà không chạy bất kỳ lệnh nào được nhắc trong đó. Nó báo cáo các script npm/pnpm/yarn/bun bị thiếu, đường dẫn tương đối bị thiếu trong đoạn mã, import tương đối hỏng, tệp dài hơn 200 dòng, tổng kích thước UTF-8 thô vượt giới hạn dự án 65.536 byte của DSH và các dòng `@path` mà DSH bỏ qua. Giới hạn: chỉ đọc bốn tệp gốc đó. Liên kết tượng trưng chỉ được đọc khi đích của nó là tệp thường trong dự án; các liên kết tượng trưng khác và FIFO bị bỏ qua. Chỉ kiểm tra đường dẫn tương đối và script được khai báo trong `package.json`; không báo cáo đường dẫn hay lệnh không xác định được. Chỉ dành cho máy tính để bàn và chỉ đọc.

**Composer Plus có thể cảnh báo khi một quy tắc hoặc tệp hướng dẫn biến mất không?** Có, bằng **Cảnh báo quy tắc bị mất** (mặc định bật). Trong **Cài đặt → Composer Plus**, mở **Cảnh báo quy tắc bị mất** và chọn một dự án. Nó chỉ so sánh commit cuối với các tệp hiện tại theo chế độ chỉ đọc và cảnh báo khi một tệp `AGENTS.md` hoặc `CLAUDE.md` trong HEAD nay không còn, hoặc một quy tắc allow/ask/deny trong `.claude/settings.json` hay `.claude/settings.local.json` bị thiếu hoặc yếu đi. Hãy tắt công tắc ở dòng đó để dừng kiểm tra; lựa chọn đã lưu vẫn còn sau khi tải lại. Giới hạn: không kiểm tra commit cũ hơn hay nhánh khác; quy tắc chỉ được so sánh theo văn bản và mức chặt chẽ; thư mục không có lịch sử git đọc được sẽ hiện ghi chú thay vì cảnh báo. Chỉ dành cho máy tính để bàn.

**Composer Plus có chặn hợp nhất khi lần rà soát không đạt không?** Có, bằng **Khóa rà soát** (mặc định tắt). Hãy bật trong **Cài đặt → Composer Plus**. Trong cuộc trò chuyện có dòng hợp nhất after_review trong nhiệm vụ, Host ghi lại cây dự án trước và sau mỗi lần chạy trực tiếp subagent rà soát, rồi đọc phán quyết cuối của nó. Lệnh hợp nhất hoặc push vào main chỉ chạy khi người rà soát không thay đổi tệp nào và đưa ra phán quyết rõ ràng (câu không có phát hiện của review-guard, các dòng phát hiện của review-guard, hoặc `Verdict: ready`). Nếu không, lệnh bị từ chối trước khi chạy, mô hình đọc lý do và kết thúc lượt, và không có vòng rà soát thứ hai nào bắt đầu. Hãy tắt công tắc ở dòng đó để cho phép lại cùng lệnh. Sau một phát hiện P0, P1 hoặc P2, việc hợp nhất chỉ chạy khi một commit đã thay đổi một tệp sau lần rà soát đó và Cổng kiểm thử đang bật cho dự án; không cần lần rà soát thứ hai. Giới hạn: nó chỉ thấy các tệp mà git nhìn thấy trong thư mục của người rà soát, nên chỉnh sửa trong trình soạn thảo bên ngoài ngoài git (ví dụ tệp bị bỏ qua) không được bao phủ; bí danh git, biến shell, công cụ hoặc API khác, hoặc dạng lệnh mà bộ phân tích văn bản không xử lý có thể vượt qua kiểm tra văn bản lệnh. Chỉ các lần chạy trực tiếp subagent after_review bắt đầu khi công tắc đang bật mới được tính; hợp nhất hoặc push sang nhánh khác và hợp nhất qua chương trình khác không qua khóa này. Chỉ dành cho máy tính để bàn.

**Composer Plus có thể chạy bài kiểm thử của dự án trước khi hợp nhất vào main không?** Có, bằng **Cổng kiểm thử** (mặc định tắt). Hãy bật trong **Cài đặt → Composer Plus**. Trước khi một cuộc trò chuyện hoặc subagent của nó hợp nhất hay push vào `main` hoặc `master`, Host chạy lệnh kiểm thử của dự án trong một cây làm việc sạch có đúng các tệp đó. Việc hợp nhất chỉ chạy sau khi bài kiểm thử đạt, và cuộc trò chuyện hiển thị lệnh cùng mã thoát. Tại đó, mỗi dự án có lệnh kiểm thử, giới hạn thời gian và tùy chọn **Hợp nhất không cần kiểm thử** riêng. Dự án không có lệnh kiểm thử không thể hợp nhất vào main cho đến khi bạn đặt một trong hai. Giới hạn: cổng chỉ đọc các lệnh gọi bash và pwsh trên máy tính này, nên không thấy việc hợp nhất qua chương trình khác, qua SSH hoặc trên github.com.

## Phát triển

Ảnh chụp màn hình được tạo lại từ một dsh dùng một lần, với mô hình giả và các dự án demo bịa ra (`acme-web`, `weather-cli`, `docs-site`), nên không chứa dữ liệu thật. Ảnh thu nhỏ của tính năng nằm trong `assets/features/` (có trong gói, hiện trong Cài đặt); ảnh chỉ dùng cho README nằm trong `docs/images/` (không có trong gói npm):

```sh
PLAYWRIGHT=/path/to/playwright node scripts/capture-screenshots.mjs /path/to/dsh/lib/bin.js
# sidebar project features (recent filter, Copy path, Collapse all): real-app test + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-sidebar-projects.mjs /path/to/dsh/lib/bin.js
# recent filter + a finished chat older than 2 hours (fake model): the project stays until you open the chat
PLAYWRIGHT=/path/to/playwright node test/browser-recent-finished.mjs /path/to/dsh/lib/bin.js
PLAYWRIGHT=/path/to/playwright node test/browser-recent-tree.mjs /path/to/dsh/lib/bin.js
# Order by status (fake model + Schedule): real-app test + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-status-order.mjs /path/to/dsh/lib/bin.js
# Next waiting chat and Option buttons (fake model): the sidebar button and Cmd+Shift+E open the waiting chats in order, the Keyboard shortcuts row, the option buttons and the question card keys, switch off + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-agentbox-ideas.mjs /path/to/dsh/lib/bin.js
# Approve button (fake model): the prompt rule in the request, one Approve button under an onay block, a double click sends the exact sentence once, no button for a live sentence or an older answer, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-approve-button.mjs /path/to/dsh/lib/bin.js
# Reject with note, Secret input, Quote in reply, Side chat and Diff notes (fake model + a test-only approval gate): the button on dsh's card, the note after the rejection in the next request, Esc; the secret card, Save, the value in no request, file or page, Decline, Stop; a right-click on a selected part of an answer → Quote → the sent message; a side question while the chat waits on a card (read-only, no queued message in it), Bring back; notes on a diff line and range → Send to composer → the sent message; switch off + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-t3code-ideas.mjs /path/to/dsh/lib/bin.js
# Quote in reply's right-click menu (two throwaway dsh, fake model): no floating button; a right-click on a selected part of a message → Copy, Quote at the pointer; This Mac and the other Mac (Remote computers), light and dark, English and Turkish (Kopyala, Alıntıla); switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-quote-menu.mjs /path/to/dsh/lib/bin.js
# Copy buttons in the other Mac's page (Remote computers, desktop): a loopback page with the clipboard permission refused, as dsh's desktop webview does; dsh's own writeClipboard and a Copy Session as Markdown write fail without the fallback and copy with it (focus and selection kept, nothing without a click); no real dsh run, no real clipboard
PLAYWRIGHT=/path/to/playwright node test/browser-remote-copy.mjs /path/to/dsh/lib/bin.js
# Quote from file preview (fake model): lines of a code, text, Markdown and PDF file in the right sidebar → Quote → the path, the line numbers and the lines in the sent message; no button for the path header; switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-preview-quote.mjs /path/to/dsh/lib/bin.js
# every Settings feature row shows a loading screenshot and a ? link to its feature page row
PLAYWRIGHT=/path/to/playwright node test/browser-settings-shots.mjs /path/to/dsh/lib/bin.js
# What's new after an update: the release notes show once (also after an install through another path), Esc and Close close them; Settings → What’s new in this version opens them again
PLAYWRIGHT=/path/to/playwright node test/browser-whats-new.mjs /path/to/dsh/lib/bin.js
# README lists and feature pages on github.com, headless: each file renders, each #feature-… (the ? links) shows the start of its row and the name
PLAYWRIGHT=/path/to/playwright node test/browser-readme-anchors.mjs
# Keep composer focus (fake model + demo skill): typing goes on after a / command + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-keep-focus.mjs /path/to/dsh/lib/bin.js
# Fit question card to window (fake model asks a long question at 1280 × 820): question, answers, Skip and Submit readable, height follows the window + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-question-fit.mjs /path/to/dsh/lib/bin.js
# Fit chat header to window (fake model, subagent + background jobs, branch pill, grants chip): no overlap from 1280 to 320 px, wide header unchanged + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-header-fit.mjs /path/to/dsh/lib/bin.js
# Running subagents in the chat header (fake model, three subagents, one done): the header shows the running count, the open list the total, off gives dsh's counter back + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-subagent-running.mjs /path/to/dsh/lib/bin.js
# Mobile connect: switch on, QR popover, a fake iPhone pairs and calls dsh through the gateway, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-mobile-connect.mjs /path/to/dsh/lib/bin.js
# Resume after restart (fake slow model, real quit and start): a running chat and a goal continue, a stopped chat does not
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-resume-restart.mjs /path/to/dsh/lib/bin.js
# Resume after restart with a queue (fake model, real quit and start): text, image, file, a drag and an edit come back in order
PLAYWRIGHT=/path/to/playwright node test/browser-resume-queue.mjs /path/to/dsh/lib/bin.js
# Feature ideas (fake model, made-up project): suggest, drag left, Undo, ✓ starts a new chat in plan mode, ▶ Build now one without, Plan all one for the Later list, a focus topic chip, Copy as checklist + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-feature-ideas.mjs /path/to/dsh/lib/bin.js
# Export chat as Markdown (fake model, made-up project): right-click → Export as Markdown…, copy and save keep the code blocks, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-export-markdown.mjs /path/to/dsh/lib/bin.js
# Content search (fake model, made-up chats): a message-only word finds its chat with the snippet, switch off + restart = titles only + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-content-search.mjs /path/to/dsh/lib/bin.js
# Turn rollback + Delete chat (fake model, made-up git project): bash edit → ↶ Chat and files → files back, .git unchanged; Delete… → Trash + its thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-turn-rollback.mjs /path/to/dsh/lib/bin.js
# Improve prompt (fake model, made-up git project): the wand sends the draft with the chat and the project, the answer replaces the draft, Cmd+Z and Undo bring it back + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-prompt-improve.mjs /path/to/dsh/lib/bin.js
# Goal check (fake model, made-up project): a failing test and a verifier "not done" keep the goal open, the agent's own test run is reused, a pass closes it, a token budget blocks it + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-goal-check.mjs /path/to/dsh/lib/bin.js
# Mark all as read, Copy message link, Edit queued message in place, Redo, Changes → This chat and Hide whitespace (fake model, made-up git projects) + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-six-features.mjs /path/to/dsh/lib/bin.js
# Changes Tree (fake model, made-up git history): the branch map (counts, colors, arrows), a branch's commits, commit files and diffs, Merged and Waiting files, back marks the box + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-changes-tree.mjs /path/to/dsh/lib/bin.js
# Branches in the workspace tree (fake model, made-up git project): a worktree becomes a project, the agent's new branch moves the chat, a deleted folder leaves the tree + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-branch-tree.mjs /path/to/dsh/lib/bin.js
# Allow for this chat with a time limit (fake model that is also the Auto Review reviewer): the grant ends after 1 hour
PLAYWRIGHT=/path/to/playwright node test/browser-grant-ttl.mjs /path/to/dsh/lib/bin.js
# Next message prediction and Complete while typing (fake models): calls, Tab, Esc, model choice + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-predict.mjs /path/to/dsh/lib/bin.js
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-complete.mjs /path/to/dsh/lib/bin.js
# Project search in a new chat: A–Z order, filter, Enter + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-project-picker.mjs /path/to/dsh/lib/bin.js
# Queue drag-and-drop and Continue with a queued message (slow fake model)
PLAYWRIGHT=/path/to/playwright node test/browser-queue-drag.mjs /path/to/dsh/lib/bin.js
PLAYWRIGHT=/path/to/playwright node test/browser-continue-queue.mjs /path/to/dsh/lib/bin.js
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-queue-stop-send.mjs /path/to/dsh/lib/bin.js
# Edit queued message in place with images and files (slow fake model) + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-queue-edit.mjs /path/to/dsh/lib/bin.js
# Task board: New task opens dsh's new chat and comes back after the first message, AI tags, live columns, Answer on the board, × with Undo, Clear all with its question (unread cards stay), Removed and Put back (kept after a restart), the switch
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-task-board.mjs /path/to/dsh/lib/bin.js
# Assistant: on by default, sidebar row under Task board, one chat in ~/Assistant (workspace-write), a reminder that runs the chat, chats_list, chat_send after its approval card, an injected chat_send rejected, no tools in other chats, automations of other chats (dsh 0.2.2+), switch off
SHOT=1 CHECK_DELAY=20 PLAYWRIGHT=/path/to/playwright node test/browser-assistant.mjs /path/to/dsh/lib/bin.js
# Subagent models in an old assistant chat: dsh's setting off, two chats, a restart with the setting on: the assistant chat gets one policy event and its subagent runs on the second model, another old chat does not
PLAYWRIGHT=/path/to/playwright node test/browser-assistant-subagent-models.mjs /path/to/dsh/lib/bin.js
# Assistant welcome card: shows above the input on the first open of the assistant chat, goes with the switch and with the first message, not in other chats
PLAYWRIGHT=/path/to/playwright node test/browser-assistant-welcome.mjs /path/to/dsh/lib/bin.js
# Assistant to-do list: the agent adds and removes items (todo_list_add, todo_list_remove), the panel at the right of the chat, the Decisions button and dialog (Done sends "Note done: …", Remove removes at once), the list after a reload, no panel or tools in other chats, the switch
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-assistant-todos.mjs /path/to/dsh/lib/bin.js
PLAYWRIGHT=/path/to/playwright node test/browser-card-stack.mjs /path/to/dsh/lib/bin.js
# Refresh in the Assistant status panel (fake model, Turkish UI): the loading state within 100 ms, the lists in less than a second, "Özet hazırlanıyor…" until the new summary, a turn without a summary, errors with Try again, keyboard, reduced motion, dark theme, the morning summary of a scheduled task opens the card (DSH_NODE runs the DeepSeek Harness app's own dsh)
PLAYWRIGHT=/path/to/playwright node test/browser-status-refresh.mjs /path/to/dsh/lib/bin.js
# Assistant callouts (fake model): the section only in the assistant chat, seven boxes with their labels and colors, the onay button under them, a closed details section (click, Enter, Space), no jump while it streams, light and dark contrast, Turkish labels, plain quotes in another chat, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-assistant-callouts.mjs /path/to/dsh/lib/bin.js
# Assistant messages only, Show earlier messages (made-up long chats): the first message on screen stays at its place after the click (at the top, below it, a chat at its end), a new reply at the end is still followed; dsh's own Load earlier keeps its place too
PLAYWRIGHT=/path/to/playwright node test/browser-load-older.mjs /path/to/dsh/lib/bin.js
# Quote in reply speed (made-up long Assistant chat, 46 projects): a right-click on selected text shows Copy, Quote in 50 ms or less in a short and a 2000-turn chat; a small scroll and the right-clicks load no hidden older pages
PLAYWRIGHT=/path/to/playwright node test/browser-quote-menu-speed.mjs /path/to/dsh/lib/bin.js
```

```sh
npm run build:locales # after editing locales/<id>.json
npm run build:readme  # after editing docs/features.json
npm test
```

**Quy tắc cho tính năng mới:** mọi dòng tính năng trong Cài đặt → Composer Plus đều hiện một ảnh chụp màn hình. Thêm id của tính năng vào `SHOT_OF` trong `client.js` và vào `SHOTS` trong `index.js`, rồi đưa kèm `assets/features/<id>.webp` (chụp từ dsh demo dùng một lần, giao diện tiếng Anh, khoảng 60 kB hoặc nhỏ hơn). Thêm tính năng, với cùng hình ảnh, vào `docs/features.json` rồi chạy `npm run build:readme`: lệnh này ghi các trang tính năng `docs/features/<id>.md`, danh sách tính năng của `README.md` và của từng `README.<id>.md` đã dịch, cùng danh sách trong `llms.txt`. `test/shots.test.mjs` thất bại khi một tính năng không có ảnh chụp màn hình, và `test/browser-settings-shots.mjs` kiểm tra trang Cài đặt thật. Danh sách kiểm tra đầy đủ cho mọi thay đổi nằm trong [AGENTS.md](AGENTS.md).

Các bài kiểm thử chạy `client.js` thật trên một React/DOM giả, và chạy `index.js` thật (phần Host) trên một repository git tạm thời. Kiểm thử gateway Tether (`test/tether-gateway.test.mjs`) dùng một dsh host giả và một gateway TLS thật. Ứng dụng iPhone nằm trong `tether/ios` (xem [tether/README.md](tether/README.md) và [tether/AGENTS.md](tether/AGENTS.md)). [docs/ROUTES.md](docs/ROUTES.md) liệt kê từng route của Host, yêu cầu của route đó và Tether có thể gọi route đó hay không. `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` kiểm tra lịch sử nhập trong trình duyệt thật, với một `dsh web` dùng một lần có `DSH_HOME` riêng; với URL của một `dsh web` đang chạy (`'<dsh web URL with ?token=…>'`), nó chỉ kiểm tra bước bật tính năng.

Gói ngôn ngữ là các tệp JSON chỉ chứa dữ liệu trong `locales/<id>.json`, được nhúng vào tệp client duy nhất bằng `npm run build:locales` (không dùng dịch vụ dịch thuật và không tải về lúc chạy). `npm test` kiểm tra mọi gói: đủ toàn bộ khóa, placeholder và ngắt dòng giống hệt bản gốc, và hành vi ngôn ngữ hệ thống/ghi đè. Để kiểm tra trên ứng dụng thật trong môi trường cô lập, với Playwright đã cài cục bộ:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` là skill `untangle-codebase` của [caldoai/skills](https://github.com/caldoai/skills), © 2026 Maze, theo Giấy phép MIT ([giấy phép của nó](assets/skills/untangle-codebase/LICENSE)).

Bộ bảo vệ lưu số lượng hữu hạn mã băm kết quả và vị trí dòng. Góp ý về phần trùng không chặn tác vụ; chỉ lời gọi giống nhau với kết quả không đổi mới có thể bị từ chối. Lệnh không rõ vẫn được so khớp chính xác. Không chứng minh tác vụ hoàn tất hoặc phát hiện mọi vòng lặp ngữ nghĩa.
