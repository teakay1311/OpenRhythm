# REO VẦN — ĐẶC TẢ SẢN PHẨM, UI/UX & KỸ THUẬT macOS 4.0 — BẢN CHỐT TRIỂN KHAI

> **Trạng thái:** Đặc tả triển khai V4 đã khóa các quyết định kỹ thuật/luồng nghiệp vụ; không có nghĩa là đã hoàn thành sản phẩm. Dùng để thiết kế, triển khai và nghiệm thu. **Không phải** tuyên bố ứng dụng đã được xây dựng, beat đã được cấp phép hoặc các bài kiểm thử đã vượt qua.  
> **Ngày chuẩn hóa:** 21/11/2026 · **Bản sửa:** V4 · **Nền tảng:** macOS native · **Ngôn ngữ:** Tiếng Việt/English · **Mô hình:** miễn phí, offline, không tài khoản, mã nguồn mở.

## 0. Cách đọc tài liệu và các quyết định đã khóa

### 0.1. Đích đến

Reo Vần là công cụ **luyện freestyle rap cá nhân**: người chơi nghe **beat nguyên bản** hoặc metronome, nhìn **bóng nảy chỉ nhịp** và **các từ gợi ý gieo vần** để rèn giữ nhịp, phản xạ, flow và ứng tác. Ứng dụng **không nghe để chấm chất lượng rap**.

Mức **“10/10” trong tài liệu này là mục tiêu về độ rõ ràng, đầy đủ và khả năng kiểm thử của bản đặc tả**, không phải một chứng nhận độc lập, cam kết pháp lý hoặc kết quả benchmark của phần mềm chưa có bản build. Những điều phụ thuộc nội dung có thật (beat, bộ từ, thử nghiệm thiết bị) được đánh dấu rõ thành điều kiện phát hành, **không bịa số liệu**.

### 0.2. Yêu cầu cố định

| Hạng mục | Quyết định bắt buộc |
|---|---|
| Nền tảng | Ứng dụng `.app` macOS native, phát hành qua `.dmg` và mã nguồn |
| Hệ thống | Đề xuất macOS 14+, Apple Silicon; Intel chỉ công bố khi có build & test thực tế |
| Phát hành chính thức | Phi thương mại, 100% miễn phí, không quảng cáo, không paywall, không gói trả phí |
| Tài khoản | Không đăng nhập, không cloud, không máy chủ bắt buộc |
| Kết nối | Chơi đầy đủ offline sau khi cài; không telemetry/analytics ngầm |
| Mã nguồn | Công khai theo **Apache 2.0**; fork có quyền thương mại theo Apache 2.0, còn **dự án chính thức** không kinh doanh |
| Beat | Chỉ đóng gói khi **được phép tái phân phối và dùng trong visualizer**, không dựa vào nhãn “free/no copyright” |
| Beat audio | Giữ **nguyên bytes file gốc**, không remix, time-stretch, đổi pitch, crossfade, trộn beat vào bản ghi hoặc xuất beat biến đổi |
| Producer | Hiển thị tên người sản xuất và credit nguồn/license; với beat nhập chưa biết: “Chưa xác định” |
| Chế độ | (1) Luyện theo beat; (2) Metronome/Tap BPM |
| Mẫu vần | AABB, ABAB, AAAA, FREE |
| Gợi ý | ALL, FIRST, LAST, NONE; FREE chỉ hỗ trợ ALL/NONE |
| Thời lượng | 8/16/32/64 bars; Unlimited khi đáp ứng điều kiện nguồn nhịp |
| Ghi âm | Tùy chọn, **vocal-only**, thu microphone; không camera/video/mixer |
| Ngôn ngữ | Ngôn ngữ **giao diện** và ngôn ngữ **luyện tập** chọn độc lập (vi/en) |
| UI | Premium Music Studio, dark purple + gold; 3 màn hình chính và một số sheet/panel phụ |

### 0.3. Cố ý không làm trong 1.0

Đăng nhập, quảng cáo, đăng bài, battle/multiplayer, xếp hạng, streak/gamification, AI chấm giọng, speech-to-text, gợi ý câu rap bằng LLM, tìm beat trực tuyến/streaming, tải beat tự động không rõ giấy phép, ghi hình, chia sẻ video, trộn vocal với beat, chỉnh sửa hoặc cắt beat, tự nhận BPM từ mọi bài hát, tempo-map cho beat đổi BPM liên tục, 16 mascot, Skia 120 FPS bắt buộc, DAW/audio editor, bộ từ điển mở rộng ngoài nhiệm vụ chọn từ gợi ý. **Không bổ sung lại các mục này khi lập trình** nếu chưa thay đổi phạm vi có phê duyệt.

### 0.4. Giới hạn phạm vi nội dung

- Beat mặc định phải được kiểm tra **từng bài một**; hiện **chưa có danh sách beat thật được phê duyệt**. Mục tiêu nội dung: khoảng 8–12 beat chất lượng, có thể phát hành ít hơn nếu không đủ nguồn hợp lệ.
- Bộ từ song ngữ phải được biên soạn/kiểm duyệt trước khi phát hành; các từ và cặp vần trong tài liệu chỉ mang tính minh họa thuật toán.
- Hỗ trợ **nhịp đều 4/4**, tempo **cố định** trong bản 1.0. Các beat có tempo thay đổi hoặc nhịp lẻ không được gắn nhãn “đã đồng bộ”.
- **Tệp beat import là dữ liệu cục bộ** và không tự động được cấp quyền phát hành trên GitHub.

---

## 1. Kiến trúc thông tin và luồng sử dụng

### 1.1. Ba màn hình chính

1. **Home / Setup**: chọn Beat hoặc Metronome; thư viện nhạc, bộ từ, ngôn ngữ, mẫu vần, Fill Mode, Duration, REC, Play.
2. **Gameplay**: theo dõi lưới **5 hàng × 4 phách**, bóng nảy và từ gợi ý; Pause/Resume, Restart, Volume, Exit, trạng thái REC.
3. **Summary**: dữ liệu buổi luyện, nghe/lưu/xóa bản ghi nếu có, Replay, đổi bộ từ và Home.

Sheet/panel phụ: **Beat Library (mở rộng)**, **Beat Details & Credits**, **Beat Timing Calibration**, **Word Pack Manager**, **Stats**, **Settings**, **Help**, **Confirm dialogs**. Không biến tất cả thành màn hình điều hướng độc lập.

### 1.2. Sơ đồ luồng

```mermaid
flowchart TD
  H[Home / Setup] --> M{Chọn nguồn nhịp}
  M -->|Beat| BL[Beat Library - Filter / Preview / Import]
  M -->|Không beat| TP[Metronome / Nhập BPM / Tap BPM]
  BL --> C[Beat metadata + quyền + BPM + downbeat]
  TP --> C2[Tempo thủ công]
  C --> S[Practice Setup]
  C2 --> S
  S --> V{Preflight hợp lệ?}
  V -->|Không| E[Thông báo lỗi cụ thể, sửa tại Setup]
  E --> S
  V -->|Có| P[Đóng băng Session Snapshot + tạo Word Plan]
  P --> CI[Count-in bốn nhịp]
  CI --> G[Gameplay - Audio Clock đồng bộ]
  G -->|Pause| PA[Paused]
  PA -->|Resume| G
  G -->|Restart| CI
  G -->|Hoàn thành/Dừng tự nguyện| R[Summary]
  R -->|Replay| P
  R -->|Home| H
  G -->|Đổi cấu hình| Q[Xác nhận thoát]
  Q --> H
```

### 1.3. Hành trình mặc định ít thao tác

Lần đầu mở → Beat mẫu đầu tiên hợp lệ hoặc Metronome → Vietnamese Word Pack cơ bản → AABB → ALL → 16 bars → **BẮT ĐẦU**. Mọi lựa chọn đã dùng lần cuối được lưu, ngoại trừ REC mặc định **tắt** cho tới khi người dùng tự bật.

---

## 2. Design System macOS

### 2.1. Token định danh của **Reo Vần** (không phải mã trích xuất từ web gốc)

| Token | Giá trị đề xuất | Vai trò |
|---|---|---|
| `bg.primary` | `#0A0616` | Nền cửa sổ |
| `bg.panel` | `#24153F` | Panel/toolbar |
| `bg.canvas` | `#170E2C` | Gameplay board |
| `brand.purple` | `#5829E8` | Chọn/active |
| `brand.gold` | `#FFA500` | Primary CTA/bóng |
| `text.primary` | `#F5F3FF` | Nội dung |
| `text.secondary` | `#C9B9ED` | Metadata |
| `rhyme.A` | `#FF9F24` | Nhóm A |
| `rhyme.B` | `#58A5FF` | Nhóm B |
| `danger` | `#F26472` | Hành động phá hủy/lỗi |
| `success` | `#62D6A0` | Đã lưu/đã kiểm tra |

Sử dụng **SF Pro/SF Symbols** cho UI chính, font hệ thống theo máy, không bắt buộc tải font bên ngoài; typography: title 24–30 pt, section 16–18 pt, body 13–15 pt, caption 11–12 pt; con số BPM/bar dùng chữ số tabular. Spacing 4/8/12/16/24/32 pt; border radius 8/12/16 pt. Không lạm dụng glassmorphism/glow.

### 2.2. Responsive desktop

| Trạng thái cửa sổ | Layout |
|---|---|
| Khuyến nghị từ `1200×760` pt | Home hai cột: Beat Library ~45%, Setup ~55%; Gameplay bảng chính lớn |
| Tối thiểu `1024×700` pt | Mọi chức năng nhìn thấy hoặc cuộn trong panel; footer CTA cố định |
| Fullscreen | Lưới tăng kích thước nhưng giữ **4 ô/phách × 5 hàng**, chữ theo giới hạn kích thước |
| Resize lúc Playing | Vị trí tính từ tiến độ audio; không dừng nhạc, không reset bar, không đổi từ |

Không thiết kế mobile; không ép nội dung dọc kiểu ứng dụng điện thoại vào Mac. Bảng Gameplay nên chiếm **65–75% chiều cao vùng nội dung**, không dùng cửa sổ phụ để hiển thị beat/filter trong lúc đang chơi.

### 2.3. Trạng thái điều khiển

Mọi control có `default`, `hover`, `pressed`, `keyboard focus`, `disabled` (có lý do), `loading/busy` khi cần, và `error` khi thao tác thất bại. Nút chính vàng; nút thứ cấp tím/trung tính; xóa dữ liệu màu đỏ và có xác nhận. Popup không chặn audio nếu chỉ xem thông tin, nhưng **cấm mở sheet sửa cấu hình khi Playing**.

Accessibility: VoiceOver label cho nút icon-only; không chỉ phân biệt vần bằng màu (hiện chữ A/B/C/D); Dynamic Type/zoom hợp lý; chỉ báo nhịp vẫn hiểu được khi **Reduce Motion**; hiển thị trạng thái Pause/REC bằng chữ, không chỉ icon; contrast kiểm tra trên nền tối.

---

## 3. Home / Setup — đặc tả từng control

### 3.1. Layout

**Header:** logo chữ riêng “REO VẦN” + `Stats` + `Settings` + `Help` + bộ chọn `VI/EN` giao diện.  
**Cột trái:** switch `Beat / Metronome`, danh sách beat rút gọn, ô tìm, `Filters`, `Sort`, `Import`, nút nghe thử, `Favorite`, nút `Chi tiết`. Khi Metronome: BPM field, `Tap BPM`, bật/tắt tiếng click và âm lượng click; **ẩn Normal/Half-time** vì người dùng chọn trực tiếp BPM luyện.  
**Cột phải:** `Practice Language`, `Word Pack`, `Word Pack Manager`, `Rhyme Scheme`, `Fill Mode`, `Bars`, `Counting`, `Count-in (4)`, `REC` (mặc định off).  
**Footer cố định:** tóm tắt beat + producer + BPM + ngôn ngữ + thời lượng ước tính; nút **BẮT ĐẦU LUYỆN TẬP**.

### 3.2. Bảng hành vi màn Home

| Control | Thao tác | Quy tắc/UI phản hồi |
|---|---|---|
| `Beat / Metronome` | Chuyển nguồn | Dừng Preview; giữ lựa chọn gần nhất riêng từng nguồn |
| `Search` | Gõ tên/tác giả | Lọc ngay, bỏ qua hoa/thường và dấu tiếng Việt khi tìm; xóa tìm không xóa beat |
| `Filters` | Mở sheet | Bộ lọc theo §4; nút Clear Filters |
| `Sort` | Chọn cách sắp | Thứ tự danh sách đổi, beat hiện chọn vẫn giữ nguyên |
| `Preview` | Phát/dừng beat | Chỉ một preview tại một thời điểm; dừng khi Start hoặc đổi beat |
| `Favorite` | Toggle | Lưu ngay cục bộ; không thay metadata giấy phép |
| `Import` | File picker | Thẩm định decode và metadata; không tự phát nhạc |
| `Details` | Mở sheet | Producer, license, nguồn, Credits, chỉnh timing bản import |
| `Word Pack` | Chọn bộ | Cập nhật kiểm tra khả năng tạo từ; không bắt đổi UI language |
| `Word Manager` | Mở sheet | Tạo/sửa/xóa bộ từ của mình; bộ mặc định chỉ đọc |
| `Scheme` | AABB/ABAB/AAAA/FREE | FREE tự chuyển Fill nếu không tương thích (xem §5) |
| `Fill Mode` | ALL/FIRST/LAST/NONE | Có tooltip và preview 4 bars; FREE chỉ ALL/NONE |
| `Bars` | 8/16/32/64/Unlimited | Kèm thời lượng ước tính; Unlimited Beat tùy điều kiện lặp |
| `Normal/Half-time` | Chọn cách đếm (chỉ Beat Mode) | Đổi **practiceBPM** của lưới, không đổi âm thanh; Metronome nhập BPM trực tiếp |
| `REC` | Bật trước Start | Giải thích vocal-only; xin quyền microphone lúc cần, có thể tắt để chơi |
| `Start` | Nhấn | Chạy preflight; nếu lỗi hiển thị ngay cạnh control liên quan |
| `Stats/Settings/Help` | Mở sheet | Không phát sinh mạng; không ghi danh tính |

### 3.3. Sheet Beat Timing — nhập BPM, Tap BPM, mốc downbeat

Mở từ `Beat Details → Chỉnh nhịp`; trong lúc Gameplay, control này không được truy cập. Layout gọn: thông tin bài/producer ở trên, **Preview (Play/Pause/Seek)** ở giữa, và ba ô `BPM`, `Tap BPM`, `Đặt nhịp 1` ở dưới.

| Control | Quy tắc |
|---|---|
| `BPM` | Nhập `effectiveSourceBPM` dạng số, cho phép 50–240; không đổi âm thanh. Nhập sai → inline error |
| `Tap BPM` | Nhấn **ít nhất 4 lần**, cho phép tối đa 12 lần. Lấy các khoảng gõ gần nhất, loại khoảng ngoài 0,25–1,2s; dùng median để giảm sai số, quy đổi `60/medianInterval`. Khoảng ngừng >2s reset chuỗi. Hiển thị kết quả ước lượng, người dùng phải xác nhận `Dùng BPM này`. Nếu BPM tính ra ngoài phạm vi → cảnh báo; không áp dụng ngầm |
| `Đặt nhịp 1` | Khi Preview đang phát/tạm dừng tại vị trí mong muốn, bấm “Đặt nhịp 1 ở vị trí hiện tại”; lưu `firstDownbeatSeconds`. Có nút nghe kiểm tra click theo beat và di chuyển mốc ±10ms/±50ms bằng phím hoặc nút; không sửa file |
| `Normal / Half-time` | Hiển thị practiceBPM tính toán. Chỉ cho Start khi `practiceBPM` trong **50–200**; ví dụ source 90, half-time 45 → tùy chọn Half-time bị disabled với giải thích |
| `Lưu timing` | Lưu override ở `BeatUserState`; với beat bundled không sửa metadata phát hành, với beat import chỉ sửa DB |
| `Khôi phục timing` | Bundled: về BPM/downbeat được publisher duyệt; imported: về metadata gốc nếu có, nếu không yêu cầu nhập lại |

Không có beat auto-BPM detector trong v1. `Tap BPM` chỉ ước lượng **nhịp mà người dùng gõ**, không đảm bảo nhận dạng cách đếm 70/140 đúng; người dùng kiểm tra bằng Preview và Normal/Half-time.

### 3.4. Preflight trước Start

1. Nguồn nhịp đã xác định: Beat hợp lệ/có thể decode hoặc BPM metronome trong khoảng **50–200**; Beat mode cũng yêu cầu `practiceBPM` trong khoảng **50–200**.
2. Beat: có `effectiveSourceBPM` đã được xác nhận trong khoảng 50–240 (`BeatUserState.effectiveBPMOverride` ưu tiên, nếu không mới dùng `BeatMetadata.sourceBPM`), `firstDownbeatSeconds ≥ 0`, file còn truy cập được, tempo 4/4 ổn định đã khai báo. Nếu metadata chưa chắc, nhắc hiệu chỉnh; nếu không biết downbeat thì **không cho tuyên bố auto-sync**.
3. Đủ từ cho toàn bộ **khối 4 bars đầu tiên** theo scheme/fill; số bars luôn là bội số của 4. Với nhiều bars, phép tạo phải khả thi theo quy tắc tránh lặp ở §5.
4. Với beat theo số bars: tính thời lượng cần thiết từ `practiceBPM` và so với số giây còn lại từ `firstDownbeatSeconds`; nếu thiếu, khóa Start và hướng dẫn chọn ít bars/beat khác hoặc chuyển Half-time→Normal.
5. Beat + Unlimited: **chỉ bật** nếu beat đã được kiểm tra lặp toàn file đúng nhịp, hoặc dùng Metronome Unlimited; nếu không, giải thích lý do và gợi ý 8/16/32/64.
6. Kiểm tra thiết bị audio output, recorder nếu REC bật, vị trí lưu tệp khả dụng; lỗi REC có lựa chọn **Tiếp tục không REC**.
7. Đảm bảo không còn Preview đang phát. Tạo bản `SessionSnapshot` bất biến và kế hoạch từ trước khi vào Count-in.

---

## 4. Beat Library — phân loại, metadata, quyền tác giả

### 4.1. Bộ lọc và sắp xếp

| Tiêu chí | Quy tắc |
|---|---|
| Genre | Boom Bap, Trap, Lo-fi, Old School, Jazz Hop, Drill, Other; một genre chính |
| BPM | Lọc theo **effectiveSourceBPM** (đã xét override nếu có), không dùng Half-time; thẻ beat hiển thị `BPM đã hiệu chỉnh` nếu khác sourceBPM |
| Mood | Chill, Energetic, Dark, Melodic, Uplifting; chọn **một mood** ở 1.0, beat có nhiều tag |
| Energy | Low / Medium / High |
| Source | Bundled / Imported |
| Favorite | All / Favorites only |
| Search | Tiêu đề **hoặc** producer, Unicode-friendly, không phân biệt hoa/thường và dấu Việt |
| Sort | A–Z, BPM tăng, BPM giảm, Mới nhập (beat imported theo `importedAt` giảm dần; beat bundled đứng sau và xếp A–Z) |

Bộ lọc giữa các nhóm = **AND**; các giá trị khi tìm tên/producer = **OR**. `Clear Filters` xóa mọi điều kiện tìm/lọc và trở về sort mặc định A–Z; **không** xóa Favorite, beat đã chọn hoặc dữ liệu. Empty state: “Không tìm thấy beat phù hợp” + `Xóa bộ lọc`. Missing file: `Không tìm thấy tệp` + `Chọn lại / Xóa khỏi thư viện`.

### 4.2. Thẻ beat và trang Detail

- Card: artwork **chỉ nếu có quyền sử dụng**, nếu không dùng icon âm nhạc do Reo Vần tạo; `Tên Beat`, `Produced by …`, `genre`, `sourceBPM`, `mood`, `Favorite`, `Preview`, `Select`, `Details`.
- Detail: title, producer, rightsholder (nếu khác), URL nguồn gốc (mở **chỉ khi người dùng nhấn**), tên + URL license, credit đầy đủ, `Original file: Unmodified`, genre/mood/energy, duration, time signature, sourceBPM, practiceBPM preview, downbeat marker, loop eligibility.
- Bundled: metadata nguồn & license **chỉ đọc**, người dùng được lưu `BPM override` và `downbeat override` riêng mà không sửa bundle/file audio. Imported: người dùng sửa tag/producer/metadata, nguồn có thể ghi “không rõ”; không gắn nhãn hợp pháp khi chưa xác minh.
- Header Gameplay và Summary luôn hiện **beat + producer**, riêng chế độ Metronome hiện “Metronome — Không có producer”. `About → Music Credits` tổng hợp mọi beat **bundled** với TASL; có thể xem riêng nguồn beat import.

### 4.3. Import beat

1. `⌘O` hoặc `Import Beat` → NSOpenPanel chọn MP3/WAV/M4A được hệ thống giải mã.
2. Đọc được thì tính **SHA-256 của bytes gốc**, lấy duration, định dạng; file nhập được **copy nguyên bytes** vào `Application Support/ReoVan/Beats/`; không normalize, cắt, đổi codec hoặc ghi đè.
3. Hash đã tồn tại: báo “Beat đã có”, mở mục cũ; **không nhân đôi file**. Hai beat khác hash nhưng cùng tên thì là hai bản riêng.
4. Mở sheet: title (lấy filename nhưng sửa được), producer (bắt buộc nhập hoặc chọn `Chưa xác định`), genre, mood, energy, `sourceBPM`, `firstDownbeatSeconds` bằng field/timing tap. Không đánh dấu beat import là CC0 khi chưa có chứng cứ.
5. `Lưu`: xác thực metadata + ghi DB atomically; nếu hủy trước Save thì xóa bản copy tạm. `Delete`: xóa **bản copy trong app** sau xác nhận, **không đụng file gốc ngoài Mac**.
6. Không upload beat ra Internet; không có phân tích từ dịch vụ online.

### 4.4. Preview/Repeat/Unlimited

- Preview chơi audio **nguyên bản từ giây 0**, cho Seek, Volume và Stop. Chọn `Start Practice` ở beat mode **seek phát từ firstDownbeatSeconds** sau count-in để lưới vào đúng bar 1; việc seek là thao tác phát, **không sửa hoặc xuất file mới**.
- Không Shuffle, Crossfade, phát liên hoàn nhiều beat. **Không tự đổi bài** khi đang chơi.
- `loopEligibility[normal|half]` chỉ ở trạng thái VERIFIED_PUBLISHER hoặc VERIFIED_USER khi **file nguyên vẹn** có firstDownbeat gần 0, độ dài là số nguyên **practice bars theo cách đếm đang chọn** (Normal/Half-time) trong sai số đã kiểm tra theo sample, điểm nối đầu–cuối nghe không đứt bất thường và BPM ổn định. Người phụ trách nội dung kiểm tra beat bundled; người dùng import có thể thực hiện kiểm tra nhịp và xác nhận thủ công, UI đánh dấu “Người dùng tự kiểm tra”, **không giả thành verified by publisher**.
- Repeat lặp **toàn file nguyên bản** không crossfade, không cắt/ghép; khi quay về đầu, tạo audio epoch mới nhưng giữ bar toàn cục tăng liên tục. Nếu điểm nối không đạt, **không cho Unlimited beat mode**; Unlimited luôn có trong Metronome.
- Beat hữu hạn ngắn hơn số bars: chặn Start với hướng dẫn. File hỏng, decode fail hoặc nguồn bị mất giữa phiên: Pause + error; không nhảy beat khác.

### 4.5. Giấy phép audio / open-source

**Code**: Apache 2.0 (fork có quyền thương mại); **bản Reo Vần chính thức** vận hành phi thương mại. **Beat** là tài sản có license riêng, không tự áp Apache 2.0 lên file nhạc.

Ưu tiên `CC0`, tiếp đến `CC BY 4.0` hoặc **ủy quyền bằng văn bản** bao gồm quyền bundling, redistributing, dùng cùng visualizer và cung cấp trong bản open-source. Chỉ chọn `CC BY-NC` nếu người quản lý quyền đồng ý rõ phạm vi phân phối lại/fork; bản 1.0 **mặc định không đóng gói CC BY-NC, CC BY-ND, CC BY-NC-ND**, vì tăng ràng buộc với bản phát hành mã nguồn mở và màn hình có hình ảnh chuyển động đồng bộ nhạc. **Không chấp nhận nhãn “no copyright”, “free download”, “royalty-free” thiếu giấy phép cho quyền tái phân phối.**

Mỗi beat bundled có manifest: title, producer, rightsholder nếu biết, sourceURL, licenseID/URL, TASL, bằng chứng cho phép, ngày rà soát, SHA-256, câu xác nhận `no remix/no modification`, kết quả kiểm tra sample/quyền và người kiểm duyệt. Repo cần `ASSET_LICENSES.md`; trong UI có `Music Credits`. Có thể phát hành **ít hơn 8 beat** nếu chưa duyệt đủ, không tự điền beat demo chưa xác minh.

Beat nhập do người dùng chịu trách nhiệm quyền sử dụng cá nhân và không được ứng dụng chia sẻ hoặc chứng thực giấy phép. **Ghi âm vocal-only** không trộn nguồn beat vào audio xuất; âm từ loa có thể lọt vào mic trong thực tế nên khuyến nghị tai nghe.

---
## 5. Word Pack & Rhyme Engine — song ngữ, dữ liệu, luật tạo vần

### 5.1. Hai ngôn ngữ độc lập

- `uiLanguage = vi | en`: **dịch mọi nhãn giao diện**, tooltip, dialog, lỗi, thông báo quyền microphone, Credits labels, Help, định dạng số/ngày phù hợp; **không** tự đổi bộ từ.
- `practiceLanguage = vi | en`: chỉ quyết định bộ từ gợi ý và quy tắc vần. Chọn UI tiếng Việt + rap tiếng Anh hoặc ngược lại đều được.
- Trạng thái hiện tại của màn Home giữ riêng `lastWordPackId` cho từng ngôn ngữ; khi chuyển practice language, ưu tiên pack gần nhất hợp lệ, nếu chưa có chọn pack mặc định đã biên tập. Khi đổi ngôn ngữ giao diện, không thay `SessionSnapshot` đang Playing.

### 5.2. Danh mục và thao tác Word Pack

- Bundled pack: chia **chủ đề** (Tự do, Đời sống, Cảm xúc, Đường phố sạch, Tình yêu...) và **độ khó** (Basic/Intermediate/Advanced). Danh sách cụ thể là công việc biên tập, **không sinh nội dung ngẫu nhiên thiếu kiểm tra**.
- User pack: `Tạo`, `Đổi tên`, `Chọn ngôn ngữ`, `Thêm/sửa/xóa family`, `Thêm/sửa/xóa từ`, `Nhân bản`, `Xóa sau xác nhận`, `Nhập TSV/CSV UTF-8` (bắt buộc ở 1.0, validate preview trước khi commit), `Xuất JSON` (bắt buộc để sao lưu user packs), không có cloud.
- Bundled pack **chỉ đọc**; muốn sửa phải Duplicate thành user pack. Không để nâng cấp phiên bản ghi đè pack cá nhân.
- Editor hiển thị **preview** các cặp/khuôn vần, nhãn chất lượng, số từ khả dụng; lỗi hiển thị cạnh đúng family/entry.
- Từ nhập tự gắn family được coi là **user-defined/unverified**, không quảng cáo là vần tuyệt đối; hỗ trợ cảnh báo chứ không tự động sửa sai âm học.

### 5.3. Chuẩn phân tích vần

**Tiếng Việt**

- Chuẩn hóa Unicode NFC, trim, collapse whitespace; giữ nguyên dấu và từ hiển thị; không dùng **so sánh chữ viết đơn thuần** làm quyết định cuối cùng.
- Mỗi tiếng có `initial`, `medial`, `nucleus`, `coda`, `tone`; đối chiếu theo **phần vần thực phát âm**. Vần chính xác: trùng phần âm học thích hợp và điều kiện thanh theo cấu hình family đã thẩm định. Vần gần: cách phát âm tương đồng đã được đánh dấu/chấp nhận riêng; **không** cho mọi từ có chung phụ âm cuối vào cùng nhóm.
- Với nhiều tiếng: entry có `rhymeAnchor` = tiếng/cụm tiếng cuối cần gieo; giữ cụm nguyên vẹn để hiển thị. Không mặc định chỉ nhìn ký tự cuối của cả cụm.
- Dữ liệu thể hiện `rhymeQuality = perfect | near | userDefined`. Bản 1.0 **mặc định chỉ chọn perfect** ở Basic; Near chỉ ở pack đã được kiểm duyệt có cấu hình cho phép.

**Tiếng Anh**

- Dựa trên **phoneme/pronunciation** và cụm âm từ nguyên âm có trọng âm cuối thích hợp; CMU Pronouncing Dictionary là một nguồn **tham khảo có license riêng**; kiểm tra license khi bundle. Không dùng hậu tố ký tự thuần túy.
- Hỗ trợ nhiều pronunciation variants; một entry giữ `pronunciationID` hoặc phoneme string được chọn. Từ lóng/tên riêng ngoài dictionary cần duyệt thủ công.
- Với phrase nhiều từ, rhyme anchor được chỉ định; không tự phát minh phát âm cho phrase chưa biết.

**Ví dụ minh họa có tính chất học thuật, không chứng nhận dữ liệu đã được kiểm thử:** tiếng Việt `chơi / rơi`, `đêm / thêm`; tiếng Anh `light / night`, `flow / show`.

### 5.4. Rhyme Scheme — cách nhóm 4 bars

Một `schemeBlock` có **4 bars**, chỉ số vị trí `0,1,2,3`.

| Scheme | Group ID theo vị trí | Quy tắc lựa family |
|---|---|---|
| AABB | `[A,A,B,B]` | Chọn **2 family khác nhau**, mỗi family ít nhất 2 entry phù hợp |
| ABAB | `[A,B,A,B]` | Chọn **2 family khác nhau**, mỗi family ít nhất 2 entry |
| AAAA | `[A,A,A,A]` | Chọn **1 family**, ít nhất 4 entry khác nhau |
| FREE | `[–,–,–,–]` | Chọn 4 từ/cụm độc lập theo pack (hoặc ô trống khi NONE), **không tuyên bố cùng vần** |

`A/B` là **vị trí nhóm trong block**, không phải nhóm cố định toàn ứng dụng. Block thứ hai có thể chọn family hoàn toàn khác nhưng vẫn tô màu AABB để người chơi đọc quy tắc. Không phải mọi block trong 64 bars đều cần một kho vần độc nhất vĩnh viễn.

### 5.5. Fill Mode — quy tắc bắt buộc, đã loại mâu thuẫn

| Scheme | ALL | FIRST | LAST | NONE |
|---|---|---|---|---|
| AABB | `1,2,3,4` | `1,3` | `2,4` | Không hiện |
| ABAB | `1,2,3,4` | `1,2` | `3,4` | Không hiện |
| AAAA | `1,2,3,4` | `1` | `4` | Không hiện |
| FREE | `1,2,3,4` (từ độc lập) | **Disabled** | **Disabled** | Không hiện |

Số `1…4` là số bar trong **mỗi block**. Những vị trí không hiển thị vẫn có thể giữ nhóm vần A/B/C bằng màu và nhãn nếu cần để người chơi biết cấu trúc, nhưng **không lộ chữ gợi ý**. Với `NONE`, ẩn cả chữ, có thể hiện pattern ở header, không hiện nghĩa vụ đoán cụ thể. Khi đổi sang FREE từ FIRST/LAST, tự chọn `ALL`, hiện toast “Tự do chỉ hỗ trợ Hiện đủ/Ẩn từ”; người dùng có thể đổi NONE.

**Thời điểm hiển thị:** từ của cả 5 bar trong viewport được **đặt sẵn và có thể đọc trước**. Ở đầu nhịp 4 của bar đó, từ đang hiện được tô sáng/pulse; **không** có cơ chế chỉ bất ngờ xuất hiện từ vào nhịp 4.

### 5.6. Sinh Word Plan — deterministic, không treo UI

1. Chọn `WordPack` đúng ngôn ngữ, phiên bản và độ khó; lọc family có đủ từ độc nhất cho block hiện tại.
2. Tạo `sessionSeed` một lần khi Start. Tạo và **lưu WordPlanSnapshot bất biến cùng toàn bộ từ đã chọn**; `Restart` và `Replay` dùng chính snapshot đó, không tạo lại từ seed hay nội dung pack có thể đã cập nhật. `Từ mới` tạo một phiên mới với seed mới.
3. Mỗi block 4 bars: ưu tiên family chưa dùng trong **4 block gần nhất**, ưu tiên các entry chưa xuất hiện trong **32 bar gần nhất**; nếu không còn lựa chọn, có thể nới cửa sổ nhớ nhưng **không** được trùng entry trong chính block, và cảnh báo nếu pack quá nhỏ.
4. Tạo toàn bộ plan trước Start cho 8–64 bars bằng tác vụ nền không chặn MainActor. Với Unlimited, chỉ tạo **8 blocks trước** và bổ sung khi còn 4 blocks; giữ bộ nhớ hiển thị tối đa **12 blocks sắp tới**, ghi các blocks đã dùng xuống WordPlanSnapshot trên đĩa, lưu thống kê tổng bằng số nguyên, không để mảng trong RAM phình vô tận. Lịch sử vòng tránh trùng là rolling window như trên.
5. Tiêu chí lỗi: không đủ group/entry sau fallback hợp lệ → hiện lỗi `WORD_POOL_INSUFFICIENT`, không tự bịa hoặc dùng từ của family không phù hợp.
6. `Restart` dùng lại WordPlanSnapshot còn trong phiên; `Replay` nạp WordPlanSnapshot đã lưu; `Từ mới` chạy preflight và seed mới. Với Unlimited chỉ Replay phần đã thực sự tạo và lưu; tiếp tục luyện Unlimited tạo block kế tiếp bằng trạng thái RNG đã được snapshot.

**Pseudocode chuẩn**:

```text
makeBlock(scheme, pack, seed, recentFamilies, recentEntries):
    requiredGroups = scheme.requiredGroups     # AABB=2x2, AAAA=1x4
    candidates = familiesAllowedByLevelAndQuality(pack)
    chosen = chooseDistinctFamilies(candidates, requiredGroups, recentFamilies, seed)
    if impossible: throw WORD_POOL_INSUFFICIENT
    for each group in requiredGroups:
        entries = chooseDistinctEntries(chosen[group], group.requiredCount,
                                        recentEntries, seed)
        if insufficient: throw WORD_POOL_INSUFFICIENT
    assign entries to scheme positions exactly
    return blockOfFourBars

visibleWords(block, fillMode):
    return maskFromTableInSection5_5(block, fillMode)
```

### 5.7. Quy tắc kiểm thử nội dung

- Với mọi block AABB, kiểm tra `family(1)=family(2)`, `family(3)=family(4)`, `family(1)≠family(3)`; ABAB và AAAA tương tự.
- Không trùng entry trong cùng block; không đưa family khác vào chỗ sai dù Random seed thay đổi.
- 100% Word Pack bundled phải có `language`, `topic`, `level`, `version`, unique ID, entries Unicode hợp lệ; mỗi family đạt tối thiểu cho scheme được công bố.
- Tạo được plan 8/16/32/64 với từng bundled pack **được phép** chọn, hoặc UI nêu rõ scheme không khả dụng. Test riêng `FREE+FIRST/LAST`, pack thiếu từ, Vietnamese Unicode, English homographs/variants và không có tiếng Anh lẫn vào pack tiếng Việt ngoài những từ cố ý được duyệt.

---

## 6. Gameplay — bố cục, trạng thái, nút điều khiển

### 6.1. Bố cục ba vùng

**Header (~12% vùng nội dung):** nút `Quay lại`; `Beat Title — Produced by NAME` hoặc `Metronome`; badge `source BPM`, `Practice BPM`, `Normal/Half-time`, `Scheme`, tiến độ `bar n / N` hoặc `bar n · ∞`.

**Board (~70%):** 5 hàng × 4 ô; hàng active rõ nét tại **hàng thứ hai** (chỉ số viewport 1), hàng trước vừa hoàn thành ở trên, ba hàng sắp đến phía dưới. Mỗi hàng có số bar, nhãn vần A/B (hoặc dấu `–` với FREE) và từ ở ô thứ tư. Các vị trí ngoài phiên hữu hạn dùng **placeholder trống có opacity nhẹ**, không tự ý tạo bar giả.

**Footer (~18%):** `Restart`, nút lớn `Pause/Resume`, biểu tượng `REC` đọc trạng thái (không bật REC giữa phiên), thanh volume, thời gian đã chơi, `Thoát`. Progressbar hiển thị khi finite; Unlimited hiển thị tổng số bars đã qua, không dùng % hoàn thành giả.

**Không có**: filter/word editor, waveform editor, bình luận, camera, battle panel, mascot lớn trong Gameplay.

### 6.2. Điều khiển chính

| Control | Enabled ở trạng thái | Hành vi chính xác |
|---|---|---|
| `Pause` | Playing | Freeze snapshot hiện tại; pause audio/metronome và vocal recorder; hiển thị “Đã tạm dừng” |
| `Resume` | Paused | Tiếp tục audio và khôi phục clock tại đúng vị trí; recorder tiếp tục nếu đã bật |
| `Restart` | CountIn/Playing/Paused | Nếu REC có dữ liệu: xác nhận `Hủy bản thu cũ / Ở lại`; reset kế hoạch về bar1; count-in mới |
| `Volume` | Playing/Paused | Chỉnh gain **phát ra loa** của beat/metronome, không ghi đè file, không vào recorder |
| `Exit` / `Esc` | CountIn/Playing/Paused | `Lưu vocal` (nếu có), `Bỏ phiên` hoặc `Tiếp tục`; không tự cộng stats hoàn thành khi bỏ |
| `Fullscreen` | Mọi trạng thái | Chỉ đổi layout, **không** reset clock/word plan |
| `Space` | Playing/Paused | Pause/Resume nếu không có text field đang focus |
| `⌘R` | Playing/Paused | Restart qua xác nhận như nút |
| `REC status` | Playing/Paused | Chỉ mở tooltip “Thu vocal-only đang bật/tắt”; không toggle khi đang chơi |
| `Back` | Playing/Paused | Cùng hành vi Exit, không xóa dữ liệu đã lưu |

Không sửa beat/BPM/Word Pack/Scheme/Fill Mode giữa Playing. Muốn đổi → Exit về Setup và tạo phiên mới. Khi Count-in, `Pause` có thể khóa và hiển thị `Đang đếm vào`; `Exit` vẫn khả dụng.

### 6.3. Vòng đời một phiên

```text
Idle → Preparing → CountIn → Playing ↔ Paused → Completed → Summary
                     ↘ Cancelled       ↘ Error
```

- **Idle:** chưa có session, chỉ Home.
- **Preparing:** preflight, đóng băng snapshot, tạo plan, nạp audio; Start bị disabled để chống double-click.
- **CountIn:** bốn click/metronome theo `practiceBPM`; REC chưa bắt đầu ghi, beat chưa phát.
- **Playing:** đầu nhịp 1 bar1 bắt đầu tại file offset downbeat; bóng và ô được tính từ audio clock.
- **Paused:** không có nhạc/animation tiến thời gian; các thành phần hiển thị không bị reset.
- **Completed:** hoàn thành đúng số bars hoặc người dùng chọn Kết thúc ở Unlimited; dừng playback, chốt stats nếu đủ điều kiện, chuyển Summary.
- **Cancelled:** người dùng bỏ phiên; không cộng `completedSessions`; có thể giữ vocal draft nếu người dùng lưu; không phát sinh điểm/trạng thái “thắng”.
- **Error:** dừng an toàn, lỗi cụ thể và lựa chọn quay lại Setup; lưu phần vocal có thể khôi phục.

### 6.4. Một bar 4/4 — luật chơi

- **Phách 1:** bóng chạm ô 1, người chơi bắt đầu câu.
- **Phách 2:** chạm ô 2, tiếp tục câu.
- **Phách 3:** chạm ô 3, chuẩn bị kết.
- **Phách 4:** chạm ô 4, từ đang hiện được nhấn màu; **khuyến khích** người chơi kết câu ở từ gợi ý, không bắt buộc nhập đáp án.
- Đến đúng ranh giới bar mới: tăng `currentBar` và đổi hàng active; renderer có thể cuộn mềm nhưng **logic không chờ animation**.
- `No Words`: chỉ nhịp và pattern, không điểm thưởng hay chấm đúng/sai.

### 6.5. Cách hiển thị 5 hàng cho phiên ngắn và cuối phiên

Giữ active tại hàng viewport số 2 (index 1). Trước bar1: vị trí “bar trước” là placeholder. Tại bar cuối: các hàng tương lai không có dữ liệu được hiển thị như những ô trống/ẩn chữ, nhưng **không đổi chiều cao hay di chuyển active sang vị trí khác**. Sau bar cuối và đúng ranh giới kế tiếp → Completed. Không hiển thị các từ vượt số bars đã chọn.

### 6.6. Cơ chế kết thúc và tính số bars

- Finite `N`: hoàn thành khi `logicalPracticeBeats >= 4*N`; ở ranh giới đó `barsCompleted = N`. Không tính bar đang dở là hoàn thành.
- Unlimited Metronome: nút `Kết thúc buổi tập` xuất hiện ở footer; số bars chốt bằng `floor(logicalPracticeBeats/4)`.
- Unlimited Beat: chỉ chạy khi loop đã đạt chuẩn; nút kết thúc giống Metronome. Không đổi bài tự động.
- Người dùng Exit giữa bar: `barsCompleted = floor(beatsElapsed/4)` chỉ là **bars đã qua**, không được ghi “đã rap đủ” hay chấm chất lượng.

---

## 7. Hoạt ảnh và các trạng thái vẽ — đặc tả vận hành

### 7.1. Bóng vàng, 4 ô và phương trình

Với một phách đang diễn ra có fractional progress `u ∈ [0,1)`:

```text
u = fract(displayPracticeBeats)
barIndex0  = floor(displayPracticeBeats / 4)
beatIndex0 = floor(displayPracticeBeats) % 4
x(u)       = beatIndex0 < 3
             ? lerp(centerX[beatIndex0], centerX[beatIndex0 + 1], u)
             : centerX[3]  # Phách 4 giữ x ở ô cuối, wrap ở bar boundary
y(u)       = baselineY - 4 * bounceHeight * u * (1 - u)
scale(u)   = 1 + 0.08 * sin(pi * u)
```

- Tại **đầu mỗi phách** `u=0`: bóng tiếp đất tại tâm ô hiện tại và bật pulse. Ở giữa phách `u≈0.5`: bóng đạt đỉnh. Đến cuối phách, bóng hạ về đường baseline ở ranh giới ô tiếp theo.
- Ở phách 4 bóng nảy tại ô cuối; tới phách 1 của bar tiếp theo, renderer **wrap sang hàng mới tại thời điểm audio boundary**; không vẽ đường chéo khổng lồ từ cuối hàng cũ lên đầu hàng mới. Cuộn lưới 150–200 ms để người chơi hiểu sự chuyển bar; vị trí nhịp luôn lấy từ clock, không từ completion của animation.
- Độ cao nảy khoảng 25–35% chiều cao ô (responsive), bán kính bóng khoảng 11–15 pt tùy kích thước lưới. Không tăng độ cao theo BPM; BPM chỉ điều chỉnh **tốc độ chuyển động**.
- Nếu Render FPS thấp, lấy `displayPracticeBeats` mới nhất để tính lại; không phát nhiều pulse bù trễ hoặc nhảy ngược theo frame cũ.

### 7.2. Trạng thái lưới và từ

| Thành phần | Idle/Upcoming | Active | Completed |
|---|---|---|---|
| Ô nhịp | Panel tối, chữ nhịp nhẹ | Nền tím sáng + viền rõ | Trở về nền tối |
| Từ vần | Hiện **trước** với alpha ~0.75–0.85 | Đầu phách 4: alpha 1, màu nhóm, scale tối đa 1.05 | Alpha ~0.45 |
| Bar | Ba hàng kế tiếp rõ 80/70/60% | Hàng 2 rõ 100% | Hàng trước 40–45% |
| Nhóm vần | Màu A/B và **chữ** | Màu/nhãn giữ nguyên | Mờ cùng bar |
| Pulse | Không | 100–180 ms ở beat onset | Không |

Mọi con số alpha/scale là **token thiết kế để thử nghiệm**; kiểm tra contrast và đọc chữ trước khi khóa bản phát hành. Từ gợi ý không bao giờ “đợi tới nhịp 4 mới sinh/hiện lần đầu”.

### 7.3. Count-in, Pause, Summary, Reduce Motion

- Count-in: bốn số `1,2,3,4` và click theo nhịp; ở cuối chu kỳ bốn phách chuyển đồng thời sang Playing tại downbeat.
- Pause: bóng và panel đóng băng đúng vị trí hiện tại; không để animation fade khiến bóng trôi thêm 1 phách.
- Resume: khôi phục theo audio clock mới, **không replay 4 click**; người dùng có thể bật tùy chọn “đếm vào lại khi Resume” ở phiên bản sau, **không có trong 1.0**.
- Summary: fade 150–250 ms sau khi engine dừng; không cần mascot/particle confetti.
- Reduce Motion: tắt parabola nảy, thay bóng chuyển ô/chỉ báo nhịp tĩnh theo timestamp; lưới đổi active không cuộn dài; không tắt hiển thị beat hiện tại.
- Mục tiêu **60 FPS khi phần cứng đáp ứng**. UI render được cập nhật từ sample/host time; FPS không phải BPM và không là điều kiện âm thanh đúng nhịp.

### 7.4. Các tình huống cần test hoạt ảnh

Bar đầu (không có previous), bar cuối (không có next), 4→1, tạm dừng giữa cung nảy, Resume, resize/fullscreen, chuyển focus ra ngoài, drop frames, macOS Reduce Motion, đổi VI/EN khiến text dài hơn và từ dài nhiều âm tiết. Khi UI không thấy, engine vẫn quản lý đúng trạng thái; quay lại view thì render ngay từ timestamp mới nhất, không “chạy bù” animation đã mất.

---

## 8. Beat, BPM, Count-in, Half-time và đồng bộ chính xác

### 8.1. Ba thông số thời gian không được nhầm

- `sourceBPM`: BPM **của nhạc gốc theo metadata nguồn** (có thể hiển thị “chưa xác minh”).
- `effectiveSourceBPM`: giá trị BPM **đã hiệu chỉnh cho visualizer** (user override nếu có, nếu không lấy sourceBPM). Không sửa audio.
- `practiceBPM`: tempo của **bóng/lưới**, `effectiveSourceBPM` ở Normal hoặc `effectiveSourceBPM/2` ở Half-time.

`firstDownbeatSeconds`: vị trí **đầu phách 1 của bar tập đầu** trong audio file. `playedSinceDownbeatSeconds`: tiến độ playback thực theo sample/host clock đã quy về mốc bắt đầu tập, **không gồm hiệu chỉnh hình ảnh**. `visualCorrectionSeconds`: offset có dấu do người dùng cân chỉnh riêng cho thiết bị, **không cộng trùng** microphone latency/Bluetooth latency theo suy đoán.

**Phân tách bắt buộc hai tiến độ trên cùng Audio Clock:** `logicalPracticeBeats` dùng cho **kết thúc phiên, barsCompleted, thời gian luyện, recorder và thống kê**; `displayPracticeBeats` dùng riêng cho **vị trí bóng/ô nhịp/từ** sau khi bù độ lệch cảm nhận. Không được để người dùng tăng/giảm visual offset làm kết thúc phiên sớm/muộn.

### 8.2. Công thức cho tempo cố định 4/4

```text
secondsPerPracticeBeat = 60.0 / practiceBPM
secondsPerPracticeBar  = 4.0 * secondsPerPracticeBeat
logicalPracticeBeats   = max(0, playedSinceDownbeatSeconds * practiceBPM / 60.0)
displayPracticeBeats   = max(0, (playedSinceDownbeatSeconds + visualCorrectionSeconds)
                                * practiceBPM / 60.0)
currentDisplayBar1     = floor(displayPracticeBeats / 4) + 1
currentDisplayBeat1    = floor(displayPracticeBeats) % 4 + 1
beatFraction           = fract(displayPracticeBeats)
barsCompleted          = floor(logicalPracticeBeats / 4)
finiteDurationSeconds  = barsSelected * secondsPerPracticeBar
```

Khi gần kết thúc phiên hữu hạn, **clamp chỉ số hàng hiển thị vào bar N** cho tới khi logic clock đạt đủ `4×N` phách; không tạo bar N+1 chỉ vì visual offset dương. Với playback seek đến firstDownbeat, `playedSinceDownbeatSeconds=0` tại điểm seek. Nếu lấy `absoluteFileSeconds` thay thế, quy đổi `playedSinceDownbeatSeconds = absoluteFileSeconds - firstDownbeatSeconds` **một lần duy nhất**. Session Clock cần kiểm thử để không trừ firstDownbeat hai lần.

- 80 BPM → 0,750 s/phách → 3,000 s/bar → 16 bars = 48,000 s.
- 120 BPM → 0,500 s/phách → 2,000 s/bar → 16 bars = 32,000 s.
- Beat Trap 140 BPM, Half-time → `practiceBPM=70`, 0,8571 s/phách. **File audio vẫn 140 BPM nguyên bản**, không thay đổi tốc độ/cao độ.
- Cách đếm Half-time chỉ phù hợp khi cấu trúc nhịp beat cho phép cảm nhận mỗi **hai phách gốc** thành một phách luyện; UI có giải thích và cho đổi trước Start.

### 8.3. Count-in và intro: chốt một chính sách nhất quán cho 1.0

**Practice playback mặc định luôn bắt đầu tại `firstDownbeatSeconds`** (seek playback; không chỉnh sửa/tạo lại file). Chu trình:

1. Preparing nạp beat nhưng **chưa play**; recorder chưa thu.
2. Count-in: bốn click/số ở `practiceBPM` trong khoảng `4 * 60/practiceBPM` giây. Metronome click là luồng âm thanh độc lập, **không ghi vào beat**; lúc này beat im lặng.
3. Phát click đếm vào ở các mốc -4, -3, -2, -1 phách so với downbeat; **sau đủ một phách kể từ click số 4**, ở mốc 0, đồng hồ nhịp bắt đầu; AVAudioPlayerNode phát từ **downbeat offset**; bóng vào **bar1/beat1**; recorder bắt đầu thu vocal.
4. Chế độ Metronome: sau count-in, metronome tiếp tục phát ở cùng BPM và phase, không có audio beat.
5. **Preview** beat vẫn phát toàn bài từ thời điểm 0. Vì luyện tập cho phép seek qua intro mà không biến đổi file, Beat Details hiển thị: “Buổi luyện bắt đầu tại downbeat XX:XX; nghe Preview để nghe intro đầy đủ”.

Cách này loại bỏ mâu thuẫn về “count-in có chồng lên intro hay không”; **1.0 không có hai biến thể đếm vào**. Không có `skipIntro=true` tự tính “đúng 2 bars” từ beat drop; mốc tập là metadata `firstDownbeatSeconds` được kiểm tra hoặc do người dùng đặt.

### 8.4. Audio Engine và clock

- Dùng `AVAudioEngine` + `AVAudioPlayerNode` (hoặc lớp native tương đương đã chứng minh timing). Audio position tính từ **sample/host time** có mapping, không dùng `Timer` SwiftUI chạy cộng dồn.
- Player cần theo dõi **epoch**: `sessionId`, `playbackStartHostTime`, `fileStartFrame`, `sampleRate`, `pausedFrame`; khi Pause/Resume tái lập mapping, không để seek/reschedule phát lặp nhiều player nodes.
- Metronome cần schedule click bằng audio timeline, **không kích tiếng click từ Timer UI**. Click ở count-in/playback có gain riêng, không xuất thành file beat. Riêng Beat Mode: click chỉ phát ở **Count-in**, không chèn click lên beat trong Gameplay.
- Renderer lấy `SessionClockSnapshot { logicalPracticeBeats, displayPracticeBeats, bar, beat, fraction, transportState }` mỗi frame. Không tự tăng counter vì có thể rớt FPS.
- Audio callbacks realtime **không** truy cập SwiftUI/MainActor, file I/O, logging nặng hoặc allocation lớn; cầu nối trạng thái ở queue phù hợp.
- Bật calibration: hiển thị click và bóng thử, cho `-250…+250 ms` bước 5 ms; `+` nghĩa là **đẩy hình ảnh sớm hơn âm thanh** theo UI giải thích. Lưu theo output device nếu định danh ổn định, còn không dùng profile “Mặc định”. Giá trị calibration thay đổi hiển thị, không làm chạy nhanh/chậm nhạc.

### 8.5. Pause/Resume, scrub, thiết bị thay đổi

- Pause: chốt `pausedFileFrame` và `logicalPracticeBeats` hiện tại, pause playback/metronome/recorder; UI frame đứng yên. Resume: schedule lại playback tại frame chính xác và khôi phục clock epoch; **không** count-in lần nữa.
- **Không có nút seek/scrub trong màn Gameplay**, vì nhảy file tùy ý sẽ làm khó định nghĩa lời và stats. Seek chỉ có ở **Preview/Beat Timing**; Restart là cách quay về đầu phiên.
- Khi output device đổi, sample rate đổi, engine config change hoặc audio interruption: **tự chuyển Paused**, dừng/khóa recorder an toàn, hiện `Thiết bị âm thanh đã thay đổi — Nhấn Tiếp tục để đồng bộ lại`; mở lại pipeline và epoch, không tự “đuổi” bằng cách tăng BPM.
- Nếu beat hết hoặc decode lỗi trước ranh giới đủ bars, **Error** (không cộng Completed); thông báo rõ và cho về Setup. Với beat bundled có metadata đủ, preflight phải phát hiện trường hợp hết sớm trước Start.
- Với loop đã duyệt, tại ranh giới cuối–đầu file tạo epoch mới và **giữ `globalPracticeBeats` tiếp diễn** theo số beats trọn vẹn mỗi vòng; audio không bị crossfade/remix. Nếu có thiếu frame hoặc drift vượt ngưỡng kiểm thử, vô hiệu loop và báo rõ.

### 8.6. Loop và cách đếm Normal/Half-time

**Không sử dụng** `loopVerified: Bool`: bằng chứng có thể đủ với Normal nhưng **không đủ** với Half-time. Ví dụ file có **3 bars gốc** = 12 phách ở 140 BPM; theo Half-time 70 BPM nó bằng **6 phách luyện** = 1,5 bars luyện, nên nối file tại thời điểm đó sẽ phá cấu trúc bar 4/4. Quy tắc:

- Tính `loopBeatsAtPracticeBPM = fileDurationSeconds × practiceBPM / 60` (sau khi kiểm tra downbeat gần 0).
- Muốn Unlimited: `loopBeatsAtPracticeBPM / 4` phải gần số nguyên dương trong tolerance căn theo sample; tài liệu QA ghi rõ tolerance theo frame, không dựa vào thời gian `Timer`.
- Nếu Normal đạt nhưng Half-time không đạt, chỉ cho Unlimited ở Normal. Nếu một trường hợp chỉ đạt theo Half-time thì đánh giá lại từ đầu, không tự tuyên bố hợp lệ.
- Quy tắc này bổ sung cho nghe kiểm tra chất lượng điểm nối, chứng thực nguồn quyền và không có intro/outro phá nhịp. **Không tự trim** để biến bài không đạt thành loop.

### 8.7. Nguồn beat không phù hợp

- Variable BPM/odd meter/live performance: đánh dấu `unsupportedTempo` và **không cho dùng chế độ đồng bộ** ở 1.0, có thể cho Preview nguyên bản và sửa metadata nếu đó chỉ là nhầm nhãn.
- Import BPM “chưa chắc”: UI yêu cầu `Tap BPM`/nhập BPM và đặt downbeat trong Beat Timing. Không tuyên bố hệ thống tự nhận diện nhịp chính xác.
- Với Normal/Half-time, các tính toán thời lượng và điều kiện beat đủ dài **phải được tính lại** trước khi cho Start.

---
## 9. Ghi âm Vocal Only — trải nghiệm và vòng đời dữ liệu

### 9.1. Những gì REC làm và không làm

- **Làm:** lấy âm từ thiết bị microphone đã chọn, ghi **chỉ kênh microphone**, xem trạng thái/cường độ cơ bản, nghe lại, lưu M4A/WAV, xóa.
- **Không làm:** capture system audio, ghi âm beat qua software loopback, trộn beat + vocal, ghi camera, biến đổi tempo/bitrate của beat, master/remix, upload bản thu, tạo video hoặc chấm điểm chất lượng rap.
- Nếu loa ngoài phát beat và microphone thu được tiếng beat **qua không khí**, bản thu vẫn có thể nghe thấy nhạc. UI hiển thị hướng dẫn “Đeo tai nghe để ghi giọng sạch”. Không tuyên bố tách giọng AI.
- Chỉ xin quyền **microphone khi REC được chọn**, sau khi giải thích; nếu từ chối, giữ cấu hình chơi và cho `Tiếp tục không ghi âm`.

### 9.2. Luồng ghi âm cố định

```text
Home: REC OFF (mặc định)
  → người dùng bật REC, cấp quyền và chọn input nếu cần
  → Preparing: chuẩn bị file tạm và input pipeline
  → CountIn: không thu
  → Playing ở bar 1: bắt đầu thu microphone
  ↔ Paused: pause ghi cùng phiên (không đưa quãng pause vào file hoàn chỉnh)
  → Completed: finalize file tạm/metadata
  → Summary: Nghe thử / Lưu M4A / Lưu WAV / Xóa
```

- File tạm được ghi tăng dần vào disk, **không giữ toàn bộ audio trong RAM**. Khi Pause/Resume, recorder pause và tiếp tục append đúng thứ tự; file xuất **không chứa khoảng im lặng do người dùng Pause**. Phải có integration test cho codec/AVAudioRecorder behavior; nếu API/codec không đáp ứng gapless, dùng đoạn thu PCM `.caf` trung gian và đóng gói vocal-only sau khi kết thúc.
- Khi Restart có REC data: dialog **`Hủy bản thu hiện tại và bắt đầu lại?`**. `Hủy bản thu` xóa draft tạm, count-in mới; `Ở lại` quay lại màn chơi, không reset.
- Khi Exit có REC data: dialog **`Lưu bản thu` / `Bỏ bản thu` / `Tiếp tục`**. `Lưu bản thu` hoàn tất bản ghi, đưa tới Summary với trạng thái `Cancelled`; **không** tính là completed session. Không REC thì `Thoát phiên? / Ở lại`.
- Khi cấp quyền bị thu hồi hoặc mic rút giữa phiên: tắt REC an toàn, hiển thị thông báo; **gameplay vẫn tiếp tục** nếu audio beat/output còn chạy. Có thể lưu đoạn vocal đã thu; không kích lại mic giữa Playing.
- Khi đang `Playing`, REC chỉ hiển thị trạng thái read-only; không cho bật hoặc đổi microphone để tránh mất đồng bộ.

### 9.3. Xem trước/lưu/xóa

- Summary: waveform dạng thanh nhẹ hoặc timeline đơn giản; Play/Pause, thời lượng; `Lưu bản thu…` mở NSSavePanel tới thư mục người dùng chọn; `Xóa` có xác nhận; nếu chưa lưu nhưng bấm Home, hỏi **Lưu / Xóa / Hủy**.
- Output mục tiêu: `.m4a` (AAC) và `.wav` (PCM) nếu định dạng có thể mã hóa trên OS mục tiêu. File metadata: thời điểm luyện, tên beat + producer (thông tin văn bản, **không nhúng beat audio**), số bars và ngôn ngữ.
- Không tự động ghi `Vocal + Beat` dù beat có CC0. Người dùng có thể dùng phần mềm ngoài để trộn dưới quyền và trách nhiệm của mình; Reo Vần **không cung cấp công cụ đó**.
- Khi crash hoặc ổ đĩa đầy: khôi phục bản thu `.caf` tạm nếu phần đã ghi hợp lệ; thông báo `Có bản thu chưa hoàn tất` tại lần mở tiếp theo với `Khôi phục / Xóa`, không tự phát tệp bị hỏng. Xử lý atomic rename khi finalize; dọn file tạm sau khi người dùng quyết định.

---

## 10. Summary, Stats và nguyên tắc thống kê trung thực

### 10.1. Màn hình Summary

- Heading: `Đã hoàn thành buổi luyện` cho Completed; `Buổi luyện đã dừng` cho Cancelled/Error. **Không** nói `Bạn rap đúng 100%` hoặc chấm điểm giọng.
- Chỉ số: `Bars hoàn thành`, `Thời gian luyện thực` (không gồm Pause, Count-in), `Beat/Metronome`, `Producer` nếu có, `sourceBPM`, `practiceBPM`, `Scheme`, `Fill Mode`, `Ngôn ngữ luyện`.
- Nút: `Chơi lại` (seed/word plan như cũ), `Từ mới` (seed mới, cấu hình giữ nguyên), `Trang chủ`; nếu REC có thêm `Nghe`, `Lưu`, `Xóa`.
- `Chơi lại` chạy preflight lại nếu file đã mất hoặc thiết bị audio đã thay đổi; không mặc định dùng file path cũ vô điều kiện.

### 10.2. Stats tối giản

- `completedSessions`: chỉ tăng khi phiên finite kết thúc đủ N bars hoặc Unlimited kết thúc chủ động **sau ít nhất 4 bars**. Không cộng phiên Cancelled/Error.
- `totalBarsCompleted`: cộng **bars hoàn thành** của phiên được tính thành Completed, không cộng các phách chưa đủ một bar.
- `totalPracticeSeconds`: tổng thời gian Playing thực cho các phiên Completed; không cộng Preview, Count-in hoặc Pause.
- `recentSessions`: 20–50 phiên gần nhất, gồm ngày, mode, beat + producer, BPM, số bars, duration, trạng thái; màn Stats chỉ cần bảng đơn giản, bộ lọc theo ngày không bắt buộc.
- Không streak, XP, leaderboard, AI scoring hoặc “accuracy %”. Có nút `Xóa toàn bộ lịch sử` riêng biệt, xác nhận mạnh; không xóa beat, packs hoặc audio đã lưu trừ khi người dùng yêu cầu riêng.
- Dữ liệu Summary của phiên Cancelled có thể hiển thị để xử lý bản thu nhưng **không** làm tăng thống kê “buổi hoàn tất”.

### 10.3. Chỉ số thời gian khi Pause/Loop

`practiceDurationSeconds = tổng các khoảng clock Playing`, không tính wall-clock tổng từ lúc mở màn. `barsCompleted = floor(logicalPracticeBeats / 4)`; với finite hoàn thành đủ N thì ép chốt đúng N. Với loop, elapsed beats toàn phiên **không reset** khi beat quay về đầu.

---

## 11. Settings, trợ giúp, bàn phím và quản lý dữ liệu

### 11.1. Settings

| Nhóm | Mục | Quy tắc |
|---|---|---|
| Giao diện | UI language vi/en | Áp dụng tức thì, giữ Practice Language |
| Mặc định | Practice Language, Scheme, Fill, Bars | Lưu cho phiên sau; không đổi snapshot đang Playing |
| Âm thanh | Master playback volume | Chỉnh nghe thử, beat và metronome ở đúng nguồn; không sửa file |
| Timing | Visual correction `-250..+250ms` | Có nhãn dấu (+) rõ, lưu theo output profile khi ổn định |
| Metronome | Click on/off, click volume | Không xen vào file beat; Count-in có thể hiển thị số ngay cả khi mute |
| Giao diện | Reduce Motion | Tắt hoạt ảnh phụ, vẫn chỉ nhịp |
| Lưu trữ | Vị trí/khối lượng dữ liệu | Xem dung lượng beat nhập, vocal drafts, pack |
| Dữ liệu | Reset Settings / Clear Stats / Delete Vocal Drafts | Ba thao tác **riêng**, xác nhận, không xóa beat mặc định |
| Thông tin | Version, Apache 2.0, Third-party licenses, Music Credits | Liên kết nguồn chỉ mở khi người dùng yêu cầu |

**Mặc định:** volume ~70% (điều khiển playback, không normalize file); scheme AABB; fill ALL; 16 bars; UI language theo OS nếu vi/en, fallback en hoặc vi theo lựa chọn sản phẩm; practice language vi; count-in 4; REC off; Reduce Motion theo System. Các giá trị âm lượng, ngôn ngữ fallback phải được pin trong test snapshots.

### 11.2. Phím tắt và ưu tiên focus

| Phím | Màn hình | Chức năng |
|---|---|---|
| `Space` | Gameplay, không focus input | Pause/Resume |
| `Esc` | Gameplay | Dialog Exit; khi sheet đang mở thì đóng sheet trước |
| `⌘R` | Gameplay | Restart (xác nhận nếu REC) |
| `⌘O` | Home | Import beat |
| `⌘,` | Home/Summary | Settings |
| `Return` | Home, không focus text | Bắt đầu nếu Start hợp lệ; không bypass preflight |
| `⌘F` | Beat Library | Focus Search |
| `Tab / Shift+Tab` | Mọi màn | Keyboard focus tuần tự |

Space trong ô Search hoặc phần soạn Word Pack phải **gõ dấu cách**, không Pause. Tooltip và VoiceOver nói rõ nút điều khiển bằng ngôn ngữ UI hiện tại.

### 11.3. Trợ giúp tích hợp

Mục Help có 4 thẻ ngắn: `Bắt đầu 60 giây`, `BPM/Normal/Half-time`, `Mẫu vần & mức gợi ý`, `REC & quyền riêng tư`. Ví dụ 4 bars dùng dữ liệu mẫu có chú thích; không cần onboarding dài hay tài khoản. First-run có thể hiện `Bỏ qua` ngay.

---

## 12. Kiến trúc macOS & hợp đồng giữa module

### 12.1. Công nghệ và ranh giới trách nhiệm

- **SwiftUI**: màn hình, sheet, biểu mẫu, tập trung keyboard/VoiceOver.
- **Canvas/TimelineView** hoặc renderer native tương đương: bóng/lưới; UI chỉ render theo `ClockSnapshot`, **không phát âm thanh**.
- **AVAudioEngine + AVAudioPlayerNode**: beat playback, metronome scheduler, sample/host clock mapping. Không dùng JavaScript AudioContext/Skia của bản web cũ.
- **AVFoundation microphone capture**: ghi vocal-only; đường thu độc lập, không kết nối playback beat vào recorder bus.
- **RhymeEngine thuần Swift**: dữ liệu vần, seed, word plan; deterministic, test không cần UI/audio.
- **Persistence**: `UserDefaults` cho settings; **SQLite (một kho metadata chính, qua GRDB với giấy phép được kiểm duyệt)** cho metadata/stats; `Application Support` cho audio import, Word Pack và recording. **Quyết định cuối:** SQLite cho dữ liệu có quan hệ (beats, overrides, word packs, snapshots, results), UserDefaults cho cài đặt; không dùng SwiftData song song. Nếu phụ thuộc GRDB không đạt rà soát license/build, viết lớp SQLite native mỏng tương thích cùng schema, không đổi schema nghiệp vụ.
- Không có backend, analytics, server search, account, cloud sync hoặc hệ thống thanh toán. Mọi external link Credits chỉ mở sau click.

### 12.2. Module boundaries

```mermaid
flowchart LR
  UI[SwiftUI Screens] --> SC[SessionController]
  UI --> BL[BeatCatalog]
  UI --> WM[WordPackManager]
  BL --> P[Local Persistence]
  WM --> P
  SC --> AU[AudioTransport]
  SC --> RH[RhymeEngine]
  AU --> CLK[SessionClock]
  CLK --> RD[GameplayRenderer]
  RH --> RD
  SC --> REC[VocalRecorder]
  SC --> ST[StatsStore]
  ST --> P
  REC --> P
```

### 12.3. Hợp đồng API nội bộ mức thiết kế

Các tên bên dưới là **interface định hướng**, không ép toàn bộ file Swift phải trùng từng ký tự. Mục tiêu là xác định đầu vào, đầu ra, sự kiện và lỗi để không có module tự quyết luật chơi.

```swift
protocol BeatCatalog {
    func list(query: BeatQuery) async throws -> [BeatCardModel]
    func importAudio(from url: URL, metadata: ImportedBeatInput) async throws -> BeatID
    func get(_ id: BeatID) async throws -> BeatMetadata
    func removeImported(_ id: BeatID) async throws
    func setFavorite(_ id: BeatID, _ value: Bool) async throws
}

protocol RhymePlanning {
    func validate(_ config: RhymeConfig, pack: WordPack) throws
    func makeFinitePlan(_ config: RhymeConfig, seed: UInt64) throws -> WordPlan
    func nextBlocks(_ state: StreamingRhymeState, count: Int) throws -> [RhymeBlock]
}

protocol AudioTransport {
    func prepare(source: AudioSource, fromFileSecond: Double) async throws
    func startAtScheduledBoundary() async throws
    func pause() async throws -> TransportPosition
    func resume(from position: TransportPosition) async throws
    func stop() async
    func clockSnapshot() -> AudioClockSnapshot
}

protocol VocalRecording {
    func checkPermission() async -> RecordingPermission
    func prepare() async throws
    func start() throws
    func pause() throws
    func resume() throws
    func finalize() async throws -> VocalDraft
    func discard() async
}

protocol SessionCoordinating {
    func preflight(_ setup: PracticeSetup) async -> PreflightReport
    func start(_ setup: PracticeSetup) async throws
    func pause() async throws
    func resume() async throws
    func restart(confirmedDiscardDraft: Bool) async throws
    func end(userInitiated: Bool) async
    func snapshot() -> SessionViewState
}
```

`AudioClockSnapshot` chứa `(audioEpochID, sampleTime, hostTime, filePositionSeconds, playedSinceDownbeatSeconds, transportState)`; `SessionViewState` chứa logicalPracticeBeats, displayPracticeBeats, bar, beat, fractionalBeat, 5 rows, word masks, REC flag, completedBars, totalBars, error. Các loại này được serialize qua value types để UI không giữ tham chiếu trực tiếp mutable của audio node.

### 12.4. Các invariant không được phá

1. **Chỉ một SessionController** có quyền `Play/Pause/Resume/Restart/Complete` cho một session; double-click Start không tạo hai âm thanh.
2. **Chỉ một nguồn clock** xác định bar, beat, vị trí bóng và thời điểm nhấn từ.
3. **SessionSnapshot bất biến** từ sau preflight; UI Settings không thay âm thầm dữ liệu phiên.
4. **File beat nguyên bytes**, thay BPM/offset/favorite/tag chỉ tạo user metadata hoặc DB record.
5. **Recorder không nhận audio beat input**, chỉ microphone; không có export mixed audio.
6. **Rhyme plan đúng scheme** theo dữ liệu đã kiểm duyệt; không hiển thị ngẫu nhiên từ khác group.
7. **Producer và giấy phép** của bundled beat không thể bị thay bằng thao tác User Edit.
8. **Stats Completed chỉ ghi một lần** theo sessionID idempotent; Pause/Resume/Restart không nhân đôi.
9. **Không có request mạng bắt buộc** để Start và chơi.
10. **Lỗi được biểu diễn có mã và hướng dẫn khắc phục**, không crash im lặng.

### 12.5. State transition table

| From | Event | To | Side effects |
|---|---|---|---|
| Idle | Start valid | Preparing | Lock Start, create snapshot |
| Preparing | Ready | CountIn | Schedule count clicks |
| Preparing | Fail | Idle/Error | Show actionable validation error |
| CountIn | Four beats ended | Playing | Start playback at downbeat, start REC if enabled |
| CountIn | Exit | Cancelled | Stop scheduled clicks, return Home |
| Playing | Pause | Paused | Freeze transport/clock/REC |
| Paused | Resume | Playing | Resume same epoch/frame mapping |
| Playing/Paused | Restart confirmed | CountIn | Reset clock/word index; discard old draft if authorized |
| Playing | Reached finite N bars | Completed | Stop transport; persist once |
| Playing | User ends Unlimited | Completed if ≥4 bars, else Cancelled | Persist by rule |
| Playing/Paused | Exit confirmed | Cancelled | Preserve or discard vocal as selected |
| Any active | Device/Decode fatal | Error or Paused | Safe stop/pause; notify UI |
| Completed/Cancelled | Home | Idle | Dispose session, keep saved data |

**Không có chuyển trực tiếp** `Playing → Change Beat` hoặc `Paused → Change Word Pack` mà vẫn giữ sessionID cũ.

---

## 13. Cấu trúc dữ liệu chuẩn và lưu trữ

### 13.1. Các entity cốt lõi

```text
BeatMetadata {
  id, title, producer, rightsholder?, originalFileHashSHA256,
  sourceURL?, licenseID?, licenseURL?, attribution?, evidencePath?,
  sourceType [bundled|imported], originalFileURL, originalFileUnmodified=true,
  genre, moods[], energy, sourceBPM?, bpmConfidence [publisherVerified|userConfirmed|unknown], timeSignature=[4,4],
  firstDownbeatSeconds?, durationSeconds, loopEvidenceByCountingMode [normal|half],
  reviewedAt?,
}
BeatUserState {
  beatId, isFavorite, lastPlayedAt?, importedAt?,
  effectiveBPMOverride?, bpmConfirmedByUser, downbeatOverrideSeconds?,
  downbeatConfirmedByUser, customTags[]
}
WordPack {
  id, language[vi|en], title, topic, level, version,
  source[bundled|user], rightsMetadata?, families[]
}
RhymeFamily { id, language, quality[perfect|near|userDefined],
              phoneticKey?, reviewedBy?, entries[] }
WordEntry { id, displayText, normalizedText, rhymeAnchor,
            pronunciation?, syllableCount?, frequencyRank?, notes? }
PracticeSetup { sourceMode, beatId?, metronomeBPM?, practiceLanguage,
  packId, scheme, fillMode, barGoal?, countingMode[normal|half],
  recEnabled, countInBeats=4 }
SessionSnapshot { id, setup, resolvedEffectiveSourceBPM?, practiceBPM,
  firstDownbeatSeconds?, wordPackVersion, randomSeed, createdAt,
  contentHash, immutableWordPlanId, clockCountingMode }
WordPlanSnapshot { id, sessionId, generatorVersion, packContentHash,
  generatedBars[], rngStateAfterLastBlock, recentFamilyIDs[], recentEntryIDs[],
  generatedUntilBar, version=1 }
SessionResult { sessionId, status[completed|cancelled|error],
  startAt, endAt, playingSeconds, barsCompleted, barGoal?,
  beatId?, producer?, practiceLanguage, scheme, fillMode,
  sourceBPM?, practiceBPM, vocalDraftId? }
VocalDraft { id, sessionId, temporaryURL, durationSeconds,
  format, status[recording|paused|finalized|saved|discarded|recoverable] }
AppSettings { uiLanguage, practiceLanguage, volume,
  clickVolume, clickEnabled, reduceMotion, visualCorrectionByOutput,
  defaultScheme, defaultFillMode, defaultBars, onboardingDone }
```

### 13.2. Manifest beat — ví dụ **giả định, KHÔNG phải bài được cấp phép**

```json
{
  "id": "demo-beat-placeholder",
  "title": "CHUA_CO_BEAT_DUOC_DUYET",
  "producer": "CHUA_XAC_MINH",
  "sourceType": "bundled",
  "sourceURL": null,
  "licenseID": null,
  "licenseURL": null,
  "sourceBPM": 90,
  "timeSignature": [4, 4],
  "firstDownbeatSeconds": 0.0,
  "durationSeconds": 120.0,
  "genre": "boom-bap",
  "moods": ["chill"],
  "energy": "medium",
  "loopEvidenceByCountingMode": {"normal": "unverified", "half": "unverified"},
  "originalFileUnmodified": true,
  "originalFileHashSHA256": "NOT_A_REAL_HASH"
}
```

**Cảnh báo:** Ví dụ trên phải **bị từ chối** bởi validator bản phát hành vì thiếu producer đã kiểm tra, nguồn, giấy phép và SHA-256 hợp lệ. Không được tự động đưa placeholder vào `Resources/Beats` của app public.

### 13.3. Quy chuẩn đường dẫn và migration

```text
~/Library/Application Support/ReoVan/
  database.sqlite                     # SQLite là nguồn lưu trữ chính duy nhất
  Beats/                              # Bản sao nguyên bytes của file import
  WordPacks/                          # Pack cá nhân
  VocalDrafts/                        # File tạm có thể khôi phục
  Recordings/                         # Bản ghi lưu trong app (nếu chọn)
  Licenses/                            # Bằng chứng/metadata khi cần
```

- App bundle chứa Beats/WordPacks bundled + asset manifests chỉ đọc; không ghi vào `.app`.
- Import audio copy từ quyền file picker qua Application Support; so SHA-256 chống trùng. App không xóa file gốc bên ngoài khi xóa Beat import.
- DB schema có `schemaVersion` và migration; settings dùng key versioned; migration idempotent và có backup trước thay đổi lớn.
- Ghi stats/metadata theo transaction; file finalize bằng temp path → atomic move; không lưu toàn bộ wave trong database hoặc RAM.
- Không sync iCloud. User backup thông qua sao lưu dữ liệu macOS, hoặc lệnh Export/Import config tùy bản sau; 1.0 không phải xây hệ thống cloud.

---
## 14. Ma trận lỗi, ngoại lệ và phản hồi UI

| ID | Tình huống | Hành vi hệ thống | Thông báo/CTA |
|---|---|---|---|
| `BEAT_MISSING` | File import bị xóa/mất | Không Start, không crash | “Không tìm thấy beat” → Chọn lại/Xóa khỏi thư viện |
| `BEAT_DECODE_FAILED` | MP3/WAV/M4A hỏng hoặc codec không hỗ trợ | Dừng Preview/Preparing, giữ beat khác | “Không đọc được tệp nhạc” → Chọn tệp khác |
| `BEAT_DUPLICATE` | SHA-256 đã tồn tại | Không copy trùng | “Beat đã có” → Mở beat hiện tại |
| `BEAT_BPM_MISSING` | Thiếu BPM hoặc invalid | Không báo auto-sync | “Nhập hoặc Tap BPM” → Beat Timing |
| `BEAT_OFFSET_MISSING` | Chưa có firstDownbeat | Không tự chọn offset bừa | “Đánh dấu nhịp 1 đầu tiên” → Beat Timing |
| `BEAT_UNSUPPORTED_TEMPO` | Variable tempo/khác 4/4 | Chỉ Preview, không sync | “Beat chưa hỗ trợ đồng bộ” |
| `BEAT_TOO_SHORT` | Không đủ bars sau downbeat | Không Start | “Chọn ít bars hơn/beat khác/Normal” |
| `BEAT_LOOP_UNVERIFIED` | Unlimited nhưng file không loop chuẩn | Disabled Unlimited | “Beat chưa phù hợp để lặp liên tục” |
| `LICENCE_MISSING_BUNDLED` | Bundled beat thiếu quyền | **Build release fail**, không đưa vào app | Báo CI với ID beat |
| `WORD_POOL_INSUFFICIENT` | Không đủ family/entry | Không dùng từ sai vần, chặn Start | “Bộ từ chưa đủ cho mẫu vần” → Chọn pack khác |
| `FILL_UNSUPPORTED` | FREE + FIRST/LAST | Auto switch ALL, toast | “Tự do chỉ hỗ trợ Hiện đủ/Ẩn từ” |
| `AUDIO_OUTPUT_CHANGE` | Rút tai nghe/đổi loa | Pause tại đúng snapshot, đồng bộ lại khi Resume | “Thiết bị âm thanh thay đổi” → Tiếp tục |
| `AUDIO_ENGINE_INTERRUPTED` | Engine restart/input lỗi | Pause an toàn hoặc Error | “Âm thanh bị gián đoạn” → Thử lại/Về Setup |
| `REC_PERMISSION_DENIED` | Người dùng từ chối mic | REC Off, vẫn chơi | “Không thể ghi giọng” → Chơi không REC/Mở Cài đặt macOS |
| `REC_INPUT_MISSING` | Mic không sẵn sàng | REC Off, không tắt beat | “Không tìm thấy microphone” |
| `REC_WRITE_FAILURE` | Hết dung lượng/IO lỗi | Dừng REC, giữ gameplay; recover draft nếu có | “Không thể tiếp tục ghi âm” |
| `IMPORT_CANCELLED` | Hủy file picker/metadata | Dọn temp copy, không tạo beat mồ côi | Không báo lỗi |
| `USER_PACK_INVALID` | TSV sai/missing group/UTF-8 lỗi | Không lưu pack không hợp lệ | Hiện dòng lỗi cụ thể + cách sửa |
| `RESTART_WITH_REC` | Restart khi đang có draft | Không tự xóa | `Hủy bản thu / Ở lại` |
| `EXIT_WITH_REC` | Exit khi có draft | Không tự discard | `Lưu / Bỏ / Tiếp tục` |
| `STATS_WRITE_FAILED` | DB không ghi được | Không báo Completed đã lưu thành công | “Không lưu được lịch sử, phiên vẫn kết thúc” |
| `UNEXPECTED_TERMINATION` | Crash/force quit | Lần sau kiểm tra draft; khôi phục có điều kiện | “Có bản ghi chưa hoàn tất” → Khôi phục/Xóa |
| `LOCAL_DATA_CORRUPT` | Settings/DB lỗi | Backup file lỗi, reset phần nhỏ nhất có thể | “Dữ liệu cục bộ cần được sửa” |

**Nguyên tắc lỗi:** người chơi vẫn được luyện nếu lỗi **không liên quan** đến nguồn nhạc, lưới hoặc từ; mọi thao tác phá hủy có xác nhận; không tự upload dữ liệu để báo lỗi; có mã lỗi nội bộ + thông báo thân thiện bằng VI/EN. Lỗi nguồn nhịp fatal phải **không** tự đổi sang một beat khác.

---

## 15. Test Matrix chi tiết và ngưỡng nghiệm thu

### 15.1. Unit tests — logic hoàn toàn xác định

| Test ID | Input | Expected |
|---|---|---|
| `T-BPM-01` | 80 BPM | 0,75 s/beat, 3,0 s/bar, 16 bars = 48,0 s |
| `T-BPM-02` | 120 BPM | 0,5 s/beat, 2,0 s/bar, 16 bars = 32,0 s |
| `T-BPM-03` | Source 140, Half-time | practiceBPM=70, original audio rate=1.0, 16 bars ≈54,857 s |
| `T-BPM-04` | `absoluteFileSec=14`, downbeat=2, BPM=90, correction=0 | elapsed=18 beats → **bar 5, beat 3** |
| `T-BPM-05` | `firstDownbeat=8.0`, practiceBPM=100 | Count-in dài 2,4 s; bắt đầu audio **ở file 8.0 s** và bar 1/beat 1 |
| `T-BPM-06` | Chỉnh visual offset từ 0 lên +150ms | Bóng/từ thay vị trí hiển thị, **không** đổi barsCompleted, thời điểm Complete hay file audio |
| `T-BPM-07` | Beat 140 BPM với file dài 12 phách gốc | Normal có thể tương ứng 3 bars; Half-time tương ứng **1,5 bars**, không cho Unlimited Half-time |
| `T-BPM-08` | Tap BPM 6 lần khoảng 0,667s | Gợi ý ≈90 BPM, chỉ lưu sau nhấn xác nhận; tạm dừng gõ >2s reset chuỗi |
| `T-RHY-01` | AABB + FIRST | Chỉ bar 1,3 có chữ |
| `T-RHY-02` | ABAB + LAST | Chỉ bar 3,4 có chữ |
| `T-RHY-03` | AAAA + FIRST | Chỉ bar 1 có chữ |
| `T-RHY-04` | AAAA + LAST | Chỉ bar 4 có chữ |
| `T-RHY-05` | FREE + FIRST | Auto ALL + toast, không crash |
| `T-RHY-06` | Fixed seed và config, Restart | Tái tạo **giống y hệt** từ/vị trí |
| `T-RHY-07` | `WORD_POOL_INSUFFICIENT` | Preflight fail, không dùng sai family |
| `T-FLT-01` | Genre Trap AND BPM 90–120 AND favorite | Chỉ beat thỏa **cả ba** |
| `T-FLT-02` | Search không dấu “tinh yeu” | Tìm được “Tình yêu” nếu metadata có |
| `T-FLT-03` | Clear Filters | Không xóa Favorites/selected beat |
| `T-STATS-01` | Finite 16 bars → Completed | completedSessions +1, bars +16 **một lần** |
| `T-STATS-02` | Exit ở bar 7, beat 2 | Không tăng completedSessions |
| `T-REC-01` | REC off | Không xin quyền mic, không tạo vocal file |
| `T-FILE-01` | Import beat A lần 2 cùng hash | 1 file nội bộ, không trùng record |
| `T-LIC-01` | Bundled beat thiếu nguồn/producer/license/hash | Build/release **bị chặn** |

Đơn vị `secondsPerBeat` và sample time sử dụng `Double`/integer frames thích hợp; so số thực với tolerance, không so equality nhị phân trực tiếp.

### 15.2. Integration tests — Audio/Gameplay

- Test 60/70/80/90/120/140/180 BPM, cả Normal và Half-time trong giới hạn hợp lý; beat gốc **không** bị phát nhanh/chậm.
- Với beat **có downbeat offset**, Count-in phải kết thúc và beat bắt đầu tại offset đã đặt; không trừ offset hai lần.
- `Pause` ở bar 5, beat 3, `Resume` sau 5 giây wall-clock: không làm nhảy sang bar 7; `logicalPracticeBeats` phải bằng giá trị trước Pause ± độ lệch sample/phase cho phép.
- 20 lần Pause/Resume liên tiếp, Restart, Resize và fullscreen: không có hai player nodes phát cùng beat, không lặp click ngoài count-in, không đổi plan.
- Khi giảm render xuống 15 FPS có kiểm soát: sau khi render trở lại, bóng chỉ đúng bar/beat hiện tại; không chạy bù 4–5 giây animation.
- Với beat loop verified: chạy qua 3 vòng, `globalPracticeBeats` tăng liên tục, không lệch phase ở điểm nối; **không** crossfade/cắt/đổi tệp beat.
- Test output built-in, headphones có dây, USB và Bluetooth; khi route đổi thì Pause + prompt, không bịa auto-calibration không đo được.
- Test record mic với beat đang phát qua tai nghe: file xuất không chứa **digital beat playback bus**; chấp nhận mic có thể ghi âm môi trường.
- Test file thiếu/hỏng/codec không hỗ trợ, micro permission denied, USB input rút giữa phiên, storage full, app force quit.

### 15.3. Mục tiêu đo lường kỹ thuật (chưa phải kết quả thực nghiệm)

- **Timing internal:** với audio test click được phát qua cùng clock chuẩn, chênh lệch giữa beat boundary logic và thời điểm visualizer tính ra phải không quá **1 frame render** khi UI đang render bình thường; không trôi tích lũy sau **30 phút**. Đây là phép đo timestamp nội bộ, **không tương đương** cảm nhận người nghe qua tai nghe.
- **Audio-to-display perception:** kiểm thử bằng loopback/quay chậm thiết bị thật và công cụ đo phù hợp, đặt **mục tiêu thử nghiệm ≤50 ms với output có dây đã hiệu chỉnh**; Bluetooth phải kiểm thử riêng và có manual correction, **không cam kết ngưỡng chung mọi thiết bị**.
- **UI responsiveness:** nhấn Pause/Resume phải có phản hồi trạng thái ngay; mục tiêu P95 ≤150 ms trên máy Mac mục tiêu, benchmark mới xác nhận.
- **Render:** mục tiêu 60 FPS trong Gameplay trên máy test tương ứng, không bắt buộc mọi cấu hình; nếu rớt frame vẫn giữ timing.
- **Memory:** Unlimited 30–60 phút không tăng bộ nhớ tuyến tính theo số bar; giới hạn word plan ahead theo §5.6, stream vocal ra đĩa.
- **Offline:** cold launch → chọn beat/word pack bundled → Start → REC (nếu được cấp quyền) → Summary đều hoạt động khi tắt Wi-Fi/Internet.

Không được tự đánh dấu “Pass” nếu chưa có log, dữ liệu hoặc bản build chạy thực tế.

### 15.4. UI/UX và accessibility checks

- Cửa sổ 1024×700, 1200×760, Fullscreen; không cắt CTA, lỗi, nút Exit, Credits.
- UI Việt/Anh: đủ space cho từ dài và thông báo, không tràn/nằm chồng.
- Các màn có thể dùng keyboard và VoiceOver; `Space` trong search không dừng game.
- Reduce Motion không làm mất tín hiệu phách và từ đang active.
- Text contrast, color-blind test: nhóm A/B nhận diện được nhờ **cả màu và nhãn**.
- Khi đang Playing, sheet thay BPM/pack/beat không mở được; khi về Setup, cấu hình mới được áp dụng.

### 15.5. Test license/build/release

- Script tự kiểm tra mọi tài nguyên bundled có `producer`, nguồn, license/evidence, SHA-256 khớp file và review record; **fail build** nếu thiếu.
- Dùng SHA-256 trước/sau import và giữa bundle với nguồn được phê duyệt để chứng minh file beat không bị chỉnh lại.
- `ThirdPartyNotices/ASSET_LICENSES.md`: đầy đủ author, nguồn, license, attribution, quyền redistrib/sync như cần.
- `README` cung cấp lệnh build, macOS/Xcode requirements, cách chạy tests và phát hành local. CI chỉ build/test mã nguồn và kiểm tra license; không tự đăng beat hoặc tạo asset mới.
- App không cần account/API; network inspector ở mode offline không xuất hiện request bắt buộc.
- Kiểm thử cài đặt release: quyền Gatekeeper và notarization trên máy Mac sạch; ghi rõ nếu bản phân phối là unsigned/self-build.

---

## 16. Quy tắc pháp lý, riêng tư và phát hành mã nguồn mở

### 16.1. Bản quyền và thương hiệu

- Tên/logo Reo Vần, UI, mô hình lưới và assets phải tự thiết kế; không copy logo, nhân vật, artwork, âm thanh không rõ quyền của The Rhyme Game.
- Mã nguồn: **Apache 2.0**. Bản phát hành chính thức luôn miễn phí và **không thương mại hóa**. Apache 2.0 cho phép các bên khác fork, phân phối và sử dụng thương mại; không tuyên bố ngược lại.
- Beat: ưu tiên **CC0**, **CC BY 4.0** hoặc giấy phép trực tiếp có quyền bundling/redistribute/synchronize. Mỗi beat giữ credit producer kể cả CC0 nếu biết.
- **CC BY-ND, CC BY-NC-ND** không đưa vào bản mặc định trừ khi có cấp phép bổ sung phù hợp. Creative Commons xem đồng bộ nhạc với hình chuyển động là một dạng chuyển thể trong phạm vi giấy phép CC; không coi app phi thương mại là miễn mọi nghĩa vụ.
- `CC BY-NC`: không phải giấy phép ưu tiên cho bản Open Source có khả năng fork thương mại, nên bản 1.0 **loại khỏi bundle mặc định**, trừ khi có quyền tái phân phối rộng hơn được xác minh.
- Các cụm “nocopyright”, “royalty free”, “free for personal use” **không thay thế hợp đồng/giấy phép**. Bản ghi vocal-only không tự tạo thêm quyền đối với beat người dùng import.
- Kiểm tra riêng quyền dùng **font, icon, CMUdict, Word Pack, hình nền**, không gán Apache 2.0 cho nội dung mà nhà phát triển không sở hữu.

### 16.2. Riêng tư

- Không tài khoản/email, không cookie theo dõi, không analytics, không remote log, không upload beat/voice.
- Camera không được truy cập vì không có tính năng video. Microphone chỉ truy cập sau lựa chọn REC và quyền hệ thống.
- Không xin quyền truy cập thư mục rộng ngoài nhu cầu import/save; dùng NSOpenPanel/NSSavePanel và sandbox/bookmark nếu cần.
- Cung cấp **PRIVACY.md** dễ hiểu: dữ liệu lưu ở đâu, ai có thể truy cập trên cùng máy, cách xóa drafts/recordings/beat imported/stats.
- Có thể mở URL Credits bằng trình duyệt **chỉ theo hành động người dùng**, không tự request mạng từ ứng dụng khi chơi.

### 16.3. Ký ứng dụng và distribution

- Build cho macOS 14+ và kiến trúc thực tế đã test; bản release nên có Code Signing, Developer ID và notarization để giảm cảnh báo Gatekeeper nếu người phát hành có điều kiện.
- Dự án open source luôn có quy trình **self-build từ source** kể cả khi binary chưa được ký; ghi minh bạch hạn chế cài đặt của bản unsigned.
- Không có hệ thống auto-updater online bắt buộc trong 1.0. README ghi cách kiểm tra release thủ công trên GitHub; app không kết nối mạng khi chỉ chơi.
- Mọi bản phát hành cần `CHANGELOG`, license manifest và kiểm thử asset; không phát hành cùng placeholder beat.

---

## 17. Cấu trúc repository và quy tắc đóng góp

```text
ReoVan/
├── ReoVanApp/
│   ├── App/                    # Entry point, navigation, dependency setup
│   ├── Features/
│   │   ├── Home/
│   │   ├── BeatLibrary/
│   │   ├── WordPacks/
│   │   ├── Gameplay/
│   │   ├── Summary/
│   │   └── Settings/
│   ├── Core/
│   │   ├── AudioTransport/
│   │   ├── SessionClock/
│   │   ├── SessionController/
│   │   ├── RhymeEngine/
│   │   ├── VocalRecorder/
│   │   └── Persistence/
│   └── Resources/
│       ├── Localization/       # vi/en
│       ├── WordPacks/          # Đã kiểm duyệt
│       ├── Beats/              # Chỉ beat đã có quyền và manifest
│       └── BeatManifest.json
├── Tests/
│   ├── Unit/
│   ├── Integration/
│   ├── UI/
│   └── Fixtures/              # Synthetic click tracks, không vi phạm license
├── Scripts/
│   ├── verify_asset_licenses.sh
│   ├── verify_beat_hashes.sh
│   └── build_release.sh
├── Docs/
│   ├── AUDIO_TIMING.md
│   ├── RHYME_DATA_SPEC.md
│   └── UI_STATES.md
├── LICENSE                    # Apache 2.0 cho mã nguồn
├── ASSET_LICENSES.md          # Từng beat/artwork/font/data
├── THIRD_PARTY_NOTICES.md
├── PRIVACY.md
├── CONTRIBUTING.md
├── CHANGELOG.md
├── README.md
└── ReoVan.xcodeproj
```

**CONTRIBUTING:** người đóng góp code phải chấp nhận Apache 2.0; đóng góp beat **không được** chỉ dán link YouTube hay nói “no copyright”; phải kèm producer, source, giấy phép quyền phân phối, bằng chứng, sample provenance nếu biết, SHA-256 và BPM/downbeat verification. PR thiếu trường bắt buộc bị từ chối. Nội dung không có quyền rõ ràng chỉ được đưa vào review queue, không đưa vào bundle.

---

## 18. Lộ trình triển khai theo module, không tạo tính năng dư thừa

| Giai đoạn | Thực hiện | Điều kiện chuyển giai đoạn |
|---|---|---|
| **A. Foundation** | SwiftUI app shell, 3 màn hình skeleton, localization VI/EN, settings, persistence, Apache 2.0/Privacy/license pipeline | Build được trên macOS mục tiêu, app mở offline, unit tests settings pass |
| **B. Content/Data** | Beat model, import giữ nguyên file + checksum, Beat filters, Word Pack model và dữ liệu vần được biên tập | Tạo đúng AABB/ABAB/AAAA/FREE theo test, manifest validator chạy |
| **C. Audio/Game Core** | Playback clock, downbeat, Normal/Half-time, count-in, game transport, board 5×4, animations | Beat/ball/word có cùng clock; test pause/resume/finite pass |
| **D. Complete UI** | Beat Library đầy đủ, Word Manager, Stats, Help, Settings, hotkeys, accessibility | Mỗi nút có trạng thái và test hành vi; 3 màn không overflow |
| **E. Vocal Only** | Quyền mic, draft streaming, Pause/Resume, save/export/delete, crash recovery | REC off không hỏi quyền; không capture beat digital bus |
| **F. Release QA** | Đo timing/FPS, USB/Bluetooth, license audit, readme build, ký/notarize nếu có | Toàn bộ P0 pass, P1 blocker xử lý, không beat chưa duyệt |

**Không đánh dấu `[x]` bất kỳ hạng mục nào khi chưa có code/test/asset tương ứng.** Phân việc cho AI Agent theo module nhưng phải dùng chung các invariant/contract đã khóa, không để agent tự thêm React SPA, Skia browser, camera, beat mixer, login hoặc dịch vụ mạng.

---

## 19. Definition of Done — checklist cuối cùng

### P0: Bắt buộc để gọi bản 1.0 là hoàn tất

- [ ] App `.app` mở/chơi offline trên macOS mục tiêu, không đăng nhập/paywall/quảng cáo/analytics.
- [ ] Home, Gameplay, Summary và mọi sheet/nút có đủ logic default/hover/focus/disabled/error.
- [ ] Beat Library search/filter/sort/favorite/import/preview/details hoạt động; producer hiển thị ở List, Details, Gameplay, Credits.
- [ ] Beat bundled có bằng chứng license hợp lệ, SHA-256, metadata, nguồn, producer, quyền redistrib/sync; file gốc không thay đổi.
- [ ] Beat import copy đúng bytes, không ghi đè file ngoài app, có BPM/downbeat editor.
- [ ] Beat 4/4 constant tempo; Normal/Half-time đổi **practiceBPM** nhưng không đổi tốc độ/pitch audio.
- [ ] Count-in 4 phách; beat practice seek đến downbeat, đồng bộ chính xác bar 1/beat 1.
- [ ] Bóng và lưới 5×4 theo audio clock; Pause/Resume/Restart/Exit/Complete nhất quán.
- [ ] AABB/ABAB/AAAA/FREE, ALL/FIRST/LAST/NONE hoạt động đúng bảng §5.5; hỗ trợ 8/16/32/64 bars; Unlimited đúng điều kiện.
- [ ] Word Pack song ngữ, dữ liệu bundled đã được biên tập; custom pack cơ bản; không gán sai family; không sinh từ tùy tiện.
- [ ] Vocal-only REC optional; không thu beat qua software bus; xử lý quyền, Pause/Resume, lưu/xóa/khôi phục draft.
- [ ] Stats chỉ tính phiên Completed, không chấm điểm giọng và không cộng hai lần.
- [ ] VI/EN độc lập UI/practice; keyboard/VoiceOver/Reduce Motion và màn hình 1024×700 hoạt động.
- [ ] Không phụ thuộc Internet khi play, không upload microphone/beat/data.
- [ ] Source Apache 2.0 build được bằng README, Notices và Asset Licenses đầy đủ; các unit/integration/UI tests P0 pass.

### P1: Kiểm soát chất lượng trước phát hành công khai

- [ ] Kiểm thử beat có intro, các mức BPM, half-time, thiết bị wired/USB/Bluetooth, chuyển route và calibration.
- [ ] Kiểm thử 30–60 phút, FPS giảm, loop đã xác minh, resize/fullscreen, thử lỗi file và ổ đĩa đầy.
- [ ] Kiểm thử package `.dmg`, Gatekeeper/signing/notarization tùy khả năng phân phối.
- [ ] Kiểm thử bản thu vocal-only với microphone tích hợp và USB; xác nhận no software mixing.
- [ ] Đối chiếu content license/credits, chất lượng beat và tính đúng vần VI/EN với người biên tập.

### Điều kiện ghi “Đạt 10/10”

1. **Đặc tả**: tất cả lựa chọn ảnh hưởng hành vi đều có quy tắc, trạng thái, dữ liệu và test case (mục tiêu của văn bản này).
2. **Sản phẩm**: chỉ được đánh giá sau khi có build macOS thực tế, beat & word packs được kiểm duyệt, kết quả test P0/P1 và số đo timing hiệu năng; không dùng điểm tự chấm để thay bằng chứng.

---

## 19A. Quyết định chốt V4 — đặc tả chuẩn tắc (ưu tiên cao hơn các ví dụ trước)

> **Quy tắc ưu tiên:** Mục 19A và Phụ lục C–E là quyết định cuối cho các tình huống được nêu. Nếu ví dụ/pseudocode ở các mục 0–19 chưa được cập nhật đầy đủ, quyết định V4 này được ưu tiên. Khi code review không được dùng giải thích cũ để ghi đè quy tắc V4. Tài liệu phân biệt **đặc tả đã khóa** với **kết quả kiểm thử chưa có**.

### 19A.1. Ma trận quyết định cuối — phạm vi

| Chủ đề | Quy định cuối | Điều kiện chấp nhận |
|---|---|---|
| Một cửa sổ | Một `WindowGroup` chính; sheet/modal nằm trong cửa sổ. Không tạo session thứ hai qua `File > New Window`; từ cửa sổ khác của hệ điều hành, chỉ kích hoạt cửa sổ hiện có. | Tối đa 1 SessionController active toàn ứng dụng |
| macOS | Target macOS 14+, Apple Silicon là cấu hình test bắt buộc; Intel là best-effort, chỉ công bố khi CI và thử máy thực tế đạt. | `Info.plist`, README, release thống nhất |
| UI language fallback | Lựa chọn thủ công `vi/en` ghi đè system locale; lần đầu macOS có locale `vi*` → `vi`, còn lại → `en`. Chuỗi localization thiếu → fallback `en` + CI fail khi phát hành. | Đầy đủ keys, không lộ key trong giao diện |
| Storage | SQLite cho dữ liệu quan hệ; UserDefaults cho tùy chọn nhẹ; file media ở Application Support; không SwiftData song song. | DB versioned, migration có test |
| User packs | TSV/CSV UTF-8 import và JSON export là **bắt buộc**, nhưng không bắt buộc xuất tất cả cài đặt ứng dụng. | Có preview, thông báo lỗi hàng/cột; rollback toàn transaction |
| Unlimited | Metronome luôn có; Beat chỉ có nếu `LoopEvidence` hợp lệ với counting mode đang chọn. | Mode khác không kế thừa chứng cứ |
| REC | Chỉ bật trước Start, không ghi click/beat vào digital recording bus, không thu count-in. | Vocal-only file verified by signal-path tests |
| Permissions | Thiếu mic → cho chơi không REC; output/audio clock không hoạt động → dừng phiên an toàn. | Không nhập nhằng input với output |
| Open source | Mã nguồn MIT; bản phân phối chính thức phi thương mại; beats có license riêng, credits producer. | Asset-license audit không bị bypass |
| Copyright | Không tái phát hành file nhạc chưa duyệt; không remix/normalize/crossfade/time-stretch; volume phát không sửa bytes. | Hash file nguồn khớp manifest |

### 19A.2. Chuẩn hóa BPM, downbeat và preflight

`sourceBPM` là metadata từ publisher/file, **được phép vắng**. `effectiveSourceBPM` là BPM đã chốt để chơi: override do người dùng xác nhận **nếu có**, nếu không dùng `sourceBPM` **chỉ khi `bpmConfidence=publisherVerified`**. Nếu cả hai chưa xác minh, Preflight trả `BEAT_BPM_UNCONFIRMED`; hướng người dùng tới Beat Timing. Không lấy một giá trị BPM giả định 90 làm giá trị thật.

- `effectiveSourceBPM` trong `[50,240]`; `practiceBPM = effectiveSourceBPM / countingDivisor`, với `countingDivisor = 1 (normal), 2 (half)`; `practiceBPM` bắt buộc `[50,200]`.
- `effectiveDownbeat` ưu tiên override **đã xác nhận** của user, sau đó tới mốc publisher đã xác minh. Nếu không có mốc hợp lệ, Start bị vô hiệu và hiển thị `BEAT_DOWNBEAT_UNCONFIRMED`.
- `effectiveDownbeat >= 0` và `< fileDuration`; marker ở vị trí sau cùng của file mà không đủ bars phải bị chặn theo thời lượng.
- Beat finite chỉ nhận file `duration - effectiveDownbeat >= barsGoal * 240/practiceBPM + guardSeconds`. `guardSeconds = 0.05` để tránh đúng ranh giới cuối file với decoder/hardware rounding; nếu file không đủ, báo chính xác giới hạn bars có thể chọn.
- `sourceBPM` và override không thay đổi bytes beat; metadata cho UI hiển thị `Xác minh bởi nhà phát hành` hoặc `Do người dùng hiệu chỉnh`. `bpmConfirmedByUser` là xác nhận riêng, không được ngầm đánh dấu sau thao tác gõ Tap BPM chưa nhấn Save.
- Metronome dùng `practiceBPM` trực tiếp `[50,200]`; không sử dụng `sourceBPM`, `downbeat`, `countingMode=half`.
- Half-time chỉ thay cách đếm lưới, **không** đổi file, thời gian phát, cao độ, hay nguồn nhịp 140 gốc. `4 practice beats` = `8 source beats` nếu divisor 2.

### 19A.3. LoopEvidence thay `loopVerified`

```text
LoopEvidence {
  beatId, countingMode: normal|half,
  status: unverified|verifiedPublisher|verifiedUser|rejected,
  checkedAgainstSHA256, checkedEffectiveBPM, checkedDownbeatSeconds,
  fileSampleRate, decodedFrameCount, estimatedPracticeBeats,
  phaseErrorFrames, seamAuditionAccepted, reviewedAt, reviewerNote?
}
```

- Mỗi `(beatId, countingMode)` có một bản chứng cứ độc lập, không dùng boolean toàn beat. Khi đổi hash file, BPM, downbeat, sample rate/decoded length → đánh dấu evidence **stale** và yêu cầu duyệt lại.
- Công thức: `estimatedPracticeBeats = decodedFrameCount / sampleRate * practiceBPM / 60`; `nearestBars = round(estimatedPracticeBeats/4)`; `phaseErrorSeconds = abs(duration - nearestBars*240/practiceBPM)`.
- Mốc kiểm tra kỹ thuật v1: `nearestBars >= 1`, `phaseErrorFrames <= max(1, round(sampleRate*0.005))` (5ms) **và** nguồn audio có downbeat `<= 0.005s`; không đảm bảo chất lượng nghe chỉ bằng toán học. File nén có priming/padding không rõ → `rejected/unverified` cho tới khi decoded frame mapping được xác minh.
- `seamAuditionAccepted=true` sau khi nghe trực tiếp điểm nối 3 vòng trên thiết bị test; cả kiểm tra phase và audition phải đạt. `verifiedUser` chỉ dùng cho beat import đã được user tự xác nhận; UI nhãn `Tự kiểm tra`, tuyệt đối không gắn nhãn publisher.
- Normal pass không suy ra Half pass; kiểm tra riêng từng cách đếm. Nếu không đạt, `Unlimited` bị khóa, **không cắt/tạo loop mới, không crossfade**.
- Khi loop: transport phát lại file nguyên bytes từ đầu, `loopIndex +=1`, `logicalPracticeBeats` tính theo **số practice beats trọn vẹn mỗi vòng + tiến độ vòng hiện tại**. Không reset stats/bar; nếu không schedule được ranh giới an toàn, chuyển Paused/Error và không gắn Completed sai.

### 19A.4. Snapshot, Restart và Replay bất biến

- `SessionSnapshot` phải tham chiếu `WordPlanSnapshot` bất biến và `packContentHash` (SHA-256 của pack canonical UTF-8); lưu **toàn bộ `WordEntry` đã chọn trong các bar đã sinh**, không chỉ ID/seed. Thay/sửa/xóa Word Pack sau phiên không được khiến Replay đổi từ.
- Finite: tạo đầy đủ `WordPlanSnapshot` trước `CountIn`; lưu cùng session. Unlimited: tạo 8 blocks trước, append theo transaction khi còn 4 blocks; lưu rolling RNG state và recent ID windows. Chỉ giới hạn bộ nhớ đang render, **không xóa dữ liệu plan đã sử dụng và cần Replay** cho tới khi áp dụng retention policy có kiểm soát.
- `Restart` trong phiên: đưa về bar đầu, **giữ nguyên word plan**, seed, beat và cài đặt; không tạo session result Completed trùng ID. Nếu có draft ghi âm, hỏi hủy theo §9.
- `Replay` từ Summary: tạo **sessionID mới** nhưng sao chép kế hoạch từ vựng bất biến của phiên cũ; với Unlimited chỉ Replay đoạn trước đó theo số bar đã sinh và khi tiếp tục thì RNG tiếp nối từ snapshot. `Từ mới` tạo seed mới và plan mới.
- `WordPlanSnapshot` có version; nếu schema cũ không thể đọc thì hiển thị `Không thể phát lại chính xác bộ từ cũ`, chỉ cho `Từ mới`, không lặng lẽ tái sinh từ pack hiện hành.
- Giới hạn lưu trữ: giữ các session summary + snapshot 90 ngày theo mặc định **chỉ khi đã thông báo rõ trong Settings**; không tự xóa bản ghi giọng người dùng đã lưu. Người dùng có thể xóa lịch sử/snapshot riêng; nếu chọn giữ lịch sử vô thời hạn, dùng on-disk pagination tránh tải toàn bộ vào RAM.

### 19A.5. State machine — bảng chuyển đầy đủ

| From | Event | To | Side effect và UI |
|---|---|---|---|
| Idle | Start hợp lệ | Preparing | Chặn Start lặp, preflight, snapshot |
| Idle | Start lỗi | Idle | Inline error, không mở audio |
| Preparing | Ready | CountIn | Schedule 4 click |
| Preparing | Cancel/Failure | Idle | Hủy tài nguyên, không ghi stats |
| CountIn | Done | Playing | Phát từ effective downbeat, REC bắt đầu |
| CountIn | Restart | CountIn | Reset click scheduler, giữ word plan |
| CountIn | Cancel/Exit | Cancelled | Dừng click, không completed |
| CountIn | Fatal audio | Error | Dừng pipeline, hướng về Setup |
| Playing | Pause | Paused | Freeze logical position, recorder pause |
| Paused | Resume | Playing | Rebase host/sample epoch, không count-in |
| Playing/Paused | Restart | CountIn | Hỏi xử lý draft REC; giữ plan và config |
| Playing/Paused | Exit confirmed | Cancelled | Chốt số bars đã qua, hỏi draft nếu có |
| Playing | finite đủ N bars | Completed | Persist một lần theo sessionID |
| Playing/Paused | End Unlimited, bars >= 4 | Completed | Dừng an toàn; không tăng bars khi paused |
| Playing/Paused | End Unlimited, bars < 4 | Cancelled | Không gắn completed |
| Playing/Paused | Output route/engine interruption | Paused | Pause audio/gameplay/recorder, banner hướng dẫn |
| Playing/Paused | Input mic mất quyền/thiết bị | Playing hoặc Paused như trước | REC tắt và finalize draft hợp lệ; beat không bị dừng vì input-only |
| Playing/Paused | Fatal decode/transport | Error | Bảo toàn draft có thể khôi phục; không completed |
| Error | Return Setup | Idle | Dispose pipeline, giữ diagnostic |
| Completed/Cancelled | Home | Idle | Hỏi draft chưa lưu, dispose |

- Khi thiết bị input **và** output cùng thay đổi: ưu tiên chính sách output → Paused; sau đó vô hiệu hóa REC nếu input không còn hợp lệ.
- Lệnh `End Unlimited` khi Paused dùng logical position cố định; không tự resume audio để đủ 4 bars.
- `Exit` trong CountIn không được tính là buổi tập đã diễn ra; `Cancelled` chỉ được lưu nếu có nội dung thực sự phát hoặc draft đáng giữ.
- Race: `Start`, `Pause`, `Resume`, `End`, `Restart` dùng serial actor/command queue. Command stale mang session ID cũ → ignored có log nội bộ, không đè trạng thái mới.

### 19A.6. Recording — tiêu chuẩn xác định và phục hồi

- REC chỉ bật tại Home trước Start; hệ thống ghi microphone sau khi đến logical beat đầu tiên, không đưa beat hay click vào digital recording bus.
- `Pause`: đóng segment PCM/C AF tạm đang ghi, dừng thu theo phiên. `Resume`: mở segment tiếp theo; `finalize` **nối liên tiếp segment microphone theo timeline playing**, không thêm wall-clock silence. Việc nối *các segment vocal của chính người dùng* không phải remix/chỉnh sửa beat. Dùng PCM `.caf` tạm trước, chỉ encode `.m4a` hoặc `.wav` khi người dùng lưu; không dựa vào pause-append codec không được kiểm chứng.
- Khung âm thanh đoạn ngắn đầu/cuối: không auto trim giọng, không normalize giọng, không giảm nhiễu; chỉ nối segment theo đúng sample order. Cho phép vài sample discontinuity sau Pause/Resume theo giới hạn audio device, không tuyên bố gapless tuyệt đối nếu không đo.
- Lost mic: ngay lập tức vô hiệu hóa REC, finalize các segment đã hợp lệ; Gameplay tiếp tục nếu output vẫn ổn định. Lost output/audio clock: Pause cả gameplay và recording. Disk full: tắt REC, báo lỗi, vẫn cho chơi khi transport ổn định.
- Draft recovery chỉ dùng file có header/container hợp lệ hoặc segment PCM kiểm tra được; file lỗi không được tự phát. Khi restart app, cho `Khôi phục bản thu` hoặc `Xóa` trong UI; không tự động upload.
- Lưu file sử dụng atomic finalization; nếu save không thành công, giữ draft và cho thử lại, không xóa trước khi xác nhận đã ghi ra đường dẫn đích.

### 19A.7. Rhyme Engine — luật kiểm duyệt có thể test

V1 dùng **family được biên tập**, không tự sinh vần ép bằng khoảng cách ký tự. `perfect/near/userDefined` là **nhãn chất lượng được biên tập và lưu**, không phải điểm AI thời gian thực. Hệ thống chỉ chọn family đạt chuẩn pack. Tránh dùng cùng family không đồng nghĩa với thay đổi nhãn A/B: nhãn A/B là vị trí trong block.

- Mỗi entry có `displayText`, `normalizedText`, `language`, `rhymeAnchor`, `pronunciation?`, `syllableCount?`, `approvalStatus: pending|approved|rejected`, `reviewNotes?`. Bundled: **tất cả entry phải approved**; user packs: cho chơi `userDefined` sau cảnh báo, không gọi đó là perfect.
- Vietnamese: NFC, âm đệm/âm chính/âm cuối/thanh theo anchor đã biên tập. Quy tắc **perfect v1** dùng cùng âm vị phần vần và cùng thanh điệu hoặc nhóm thanh điệu **theo quy tắc pack được công bố trước**; không âm thầm thay đổi giữa các lần build. Ví dụ `chơi/rơi`, `đêm/thêm` dùng trong test; trường hợp tương đồng ngẫu nhiên do phụ âm cuối không đủ điều kiện auto-approve.
- English: anchor phoneme sequence từ nguyên âm trọng âm cuối đến cuối từ; nhiều cách đọc phải gắn pronunciation variant rõ. Nếu CMUdict được đóng gói, phải có license notice; từ ngoài từ điển vẫn có thể nhập thủ công và gắn unverified.
- FREE: ALL dùng 4 entry độc lập, NONE không render chữ; FIRST/LAST disabled cả UI và engine. AABB/ABAB phải có 2 family phân biệt và >=2 entry/family; AAAA >=4 entry/family; không có fallback trộn family bất hợp lệ.
- Trình sinh từ dùng PRNG có seed và thuật toán versioned (ví dụ PCG32); cùng `seed + packContentHash + generatorVersion + scheme` phải tạo cùng finite plan byte-for-byte. Khi pack thay đổi, Replay dùng snapshot chứ không trông chờ PRNG. Không dùng `random()` không-seed ở logic chọn từ.
- Preflight kiểm tra mọi bundled pack hợp lệ ở toàn bộ chế độ được quảng cáo. Pack không đủ để bảo đảm finite 64 bars **không nhất thiết phải có 64 từ khác nhau**; cho phép lặp qua các block nhưng không lặp trong 1 block và ưu tiên cửa sổ tránh trùng có quy tắc.

**Fixture kiểm thử tối thiểu (bắt buộc phiên bản 1.0):**

| ID | Input/Pack | Expected |
|---|---|---|
| VI-01 | family A: chơi/rơi; B: đêm/thêm | AABB/ABAB hợp lệ; distinct family |
| VI-02 | A: chơi/rơi/bơi/vơi | AAAA hợp lệ |
| VI-03 | A: chơi; B: đêm/thêm | AABB từ chối, `WORD_POOL_INSUFFICIENT` |
| VI-04 | Unicode NFC/NFD tương đương | Chuẩn hóa thành cùng canonical text; duplicate không được lách |
| VI-05 | “sáng/bàn” bị gắn perfect chỉ dựa chữ gần | Không auto-approve perfect |
| EN-01 | light/night; flow/show | AABB hợp lệ |
| EN-02 | lead (verb/noun), pronunciation khác nhau | Phải chỉ rõ variant; thiếu variant → unverified |
| EN-03 | Phrase có rhymeAnchor được chỉ định | So anchor, không so ký tự cuối cả câu |
| MIX-01 | English entry trong vi pack không được duyệt | Validator reject hoặc yêu cầu deliberate exception |
| FILL-01 | AABB FIRST/LAST | FIRST bars 1,3; LAST 2,4 |
| FILL-02 | ABAB FIRST/LAST | FIRST bars 1,2; LAST 3,4 |
| FILL-03 | AAAA FIRST/LAST | FIRST bar 1; LAST bar 4 |
| FILL-04 | FREE FIRST/LAST | Disabled, engine rejects |
| RNG-01 | Same seed/content hash/version | Kế hoạch giống hệt |
| RNG-02 | Word Pack thay đổi sau Completed | Replay vẫn giống nhờ snapshot |

### 19A.8. Schema SQL & hợp đồng dữ liệu V4

CSDL SQLite cần tối thiểu các bảng (`id` TEXT primary key; datetime ISO-8601 UTC; JSON column được validate theo schema/version):

```sql
PRAGMA foreign_keys = ON;
CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, applied_utc TEXT NOT NULL);
CREATE TABLE beats(id TEXT PRIMARY KEY, source_type TEXT NOT NULL,
 title TEXT NOT NULL, producer TEXT NOT NULL, file_path TEXT NOT NULL,
 sha256 TEXT NOT NULL, source_bpm REAL, downbeat_seconds REAL,
 duration_seconds REAL NOT NULL, metadata_json TEXT NOT NULL);
CREATE UNIQUE INDEX beats_source_hash ON beats(sha256);
CREATE TABLE beat_user_state(beat_id TEXT PRIMARY KEY REFERENCES beats(id) ON DELETE CASCADE,
 favorite INTEGER NOT NULL DEFAULT 0, bpm_override REAL, bpm_confirmed INTEGER NOT NULL DEFAULT 0,
 downbeat_override REAL, downbeat_confirmed INTEGER NOT NULL DEFAULT 0,
 imported_utc TEXT, tags_json TEXT NOT NULL DEFAULT '[]');
CREATE TABLE loop_evidence(beat_id TEXT NOT NULL REFERENCES beats(id) ON DELETE CASCADE,
 counting_mode TEXT NOT NULL CHECK(counting_mode IN ('normal','half')),
 status TEXT NOT NULL, evidence_json TEXT NOT NULL,
 PRIMARY KEY(beat_id,counting_mode));
CREATE TABLE word_packs(id TEXT PRIMARY KEY, language TEXT NOT NULL,
 source_type TEXT NOT NULL, version INTEGER NOT NULL, content_hash TEXT NOT NULL,
 payload_json TEXT NOT NULL);
CREATE TABLE sessions(id TEXT PRIMARY KEY, created_utc TEXT NOT NULL,
 snapshot_json TEXT NOT NULL, result_json TEXT, status TEXT NOT NULL);
CREATE TABLE word_plan_snapshots(id TEXT PRIMARY KEY, session_id TEXT NOT NULL
 REFERENCES sessions(id) ON DELETE CASCADE, schema_version INTEGER NOT NULL,
 payload_json TEXT NOT NULL);
CREATE TABLE vocal_drafts(id TEXT PRIMARY KEY, session_id TEXT NOT NULL
 REFERENCES sessions(id) ON DELETE CASCADE, status TEXT NOT NULL,
 file_path TEXT NOT NULL, payload_json TEXT NOT NULL);
```

- Bundled beat manifest được import vào DB ở first launch/upgrade nhưng **nguồn phát hành là read-only bundle manifest**; user overrides không ghi đè cột license/producer đã duyệt. Khi upgrade phải upsert có phân biệt bản bundled và imported, giữ nguyên override.
- **Không xóa âm thanh người dùng do cascade DB session**: trước khi xóa session phải tách bản thu đã save khỏi draft/session hoặc dùng bảng recordings riêng và đường dẫn sở hữu độc lập. Foreign key draft chỉ tham chiếu file tạm chưa save.
- Ghi `WordPlanSnapshot` + `SessionSnapshot` trong transaction trước CountIn; `SessionResult` update idempotent bằng `sessionId`. App crash sau một write phải khôi phục trạng thái nhất quán.
- JSON canonical dùng keys sắp xếp, Unicode NFC, version rõ; hash tạo từ payload canonical thay vì từ presentation text; `settings` nằm UserDefaults versioned.
- SQLite file backup trước migration schema; upgrade thất bại rollback, không chạy app với DB nửa chuyển đổi.

### 19A.9. Import TSV/CSV và JSON — hợp đồng tối thiểu

- TSV UTF-8: `text<TAB>familyId<TAB>rhymeAnchor(optional)`; CSV có header `text,familyId,rhymeAnchor`, dấu `,` và quote theo RFC 4180; BOM UTF-8 được xử lý; không tự đoán ngôn ngữ.
- Một dòng tối đa 200 ký tự hiển thị, tối đa 5.000 entries/pack ở v1; dòng trống bỏ qua, duplicate canonical trong cùng pack báo lỗi; unknown family có thể tạo nhóm mới trong preview **chỉ khi user xác nhận**. Header/column sai → thông báo số dòng.
- Import là preview trước với số dòng hợp lệ/lỗi; có lỗi nghiêm trọng → không commit nửa file, người dùng sửa rồi thử lại. Sau import vẫn cần test family đủ entry theo scheme; pack chưa phù hợp có thể lưu dạng draft nhưng Start bị khóa với lý do cụ thể.
- JSON export có `schemaVersion`, `pack`, `exportedAt`, `contentHash`; import JSON làm validate checksum, language, count, no embedded executable content; trùng id yêu cầu `Tạo bản sao` hoặc `Ghi đè` có xác nhận. Không tự tải tệp từ mạng.

### 19A.10. Màn hình & quyền ưu tiên keyboard

- App có **một cửa sổ chính**. Home/Setup, Gameplay, Summary là các view chính; sheets thuộc một cửa sổ. Khi `Playing`, `⌘,` chỉ mở Settings xem **các tùy chọn không làm đổi phiên**, phần thay đổi Audio/Language/Pack disabled có giải thích; không mở import beat hoặc chỉnh timing.
- `Space` chỉ điều khiển Play/Pause khi Gameplay là vùng nhận phím và **không có focus trong text field, button kích hoạt bằng Space hoặc modal**. Tại Beat Timing, Space được ưu tiên Preview; tại Search, Space nhập dấu cách.
- `Esc` đóng sheet trên cùng trước; nếu không có sheet và đang Gameplay, mở Exit Confirm; phím tắt khác không xuyên qua confirmation dialog.
- Trong trạng thái `Paused`, `Restart`, `Exit`, `End Unlimited` vẫn dùng được; `REC` là badge read-only; nút Play hiển thị Resume.
- Resize 1024×700 tới fullscreen không mất điều khiển; giới hạn text line, ellipsis phải có tooltip hoặc accessible label đầy đủ; Credits không bị ẩn khỏi người dùng.
- Đồng bộ focus khi đóng sheet: trả focus về nút mở sheet. Error chuyển focus tới nhãn lỗi/field gây lỗi.

### 19A.11. Ngưỡng nghiệm thu và đối tượng QA

**Unit:** 100% fixture P0 ở bảng §19A.7 và bảng State Machine qua tự động; test boundary BPM (49/50/200/201/240), source/half combinations, downbeat=0/missing/out of range, beat thiếu độ dài, loop normal pass half fail, retry double Start, replay sau pack edit.

**Audio integration:** dùng click track chuẩn tạo **phục vụ test nội bộ** (không đưa vào thư viện release) với downbeat 0 và offset 8s, BPM 70/80/90/120/140/180. So timestamp clock theo sample; 30 phút không có drift tích lũy do UI timer; Pause/Resume 20 lần; output device change; latency correction chỉ ảnh hưởng renderer không ảnh hưởng `barsCompleted` hoặc `Completed` timestamp.

**Visual QA:** active bar luôn đúng theo logical/audio sample clock; 5 hàng ổn định từ bar đầu tới bar cuối, không render bar N+1; FPS giảm còn 15 không gây chạy bù animation; `Reduce Motion` vẫn chỉ nhịp được.

**Recording QA:** micro denied, input unplug, disk full, restart có draft, crash recovery, không digital beat bus trong vocal; segment PCM concat không chèn wall-clock pause; khôi phục file chưa finalize; bản lưu đã ghi không bị xóa do thao tác xóa stats.

**Legal/Release:** không bundled asset khi thiếu producer/license/URL/evidence/hash; nguồn chưa xác minh phải fail kiểm tra release; `ASSET_LICENSES.md` và Music Credits khớp manifest; DMG thực tế cần chạy trên máy Mac sạch; notarization chỉ tuyên bố nếu có log Apple; unsigned release ghi rõ.

**Exit criteria:** Không có P0 chưa giải quyết, các test P0 đều Pass có artifact log + phiên bản build + môi trường test; không ghi “10/10 vận hành” khi chưa có kết quả thực nghiệm. `10/10 đặc tả` có nghĩa là mọi quyết định nằm trong phạm vi tài liệu có quy tắc xác định và kiểm thử được; không bảo đảm beat hoặc word packs thực tế đã được duyệt.

---

## 20. Nguồn kỹ thuật/pháp lý để người triển khai kiểm chứng

**Nguồn tham khảo bên ngoài; các quyết định sản phẩm là đề xuất của Reo Vần, không phải tính năng đã xác minh của The Rhyme Game:**

1. Open Source Initiative — [The Open Source Definition](https://opensource.org/osd) (không cấm mục đích thương mại trong open source).
2. Apache Software Foundation — [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).
3. Creative Commons — [FAQ về đồng bộ nhạc với hình ảnh và Adapted Material](https://creativecommons.org/faq/).
4. Creative Commons — [Best practices for attribution](https://wiki.creativecommons.org/wiki/Best_practices_for_attribution).
5. Apple — [AVAudioPlayerNode](https://developer.apple.com/documentation/avfaudio/avaudioplayernode) (thời gian playback và scheduling).
6. Apple — [AVAudioEngine](https://developer.apple.com/documentation/avfaudio/avaudioengine).
7. Apple — [Microphone authorization on macOS](https://developer.apple.com/documentation/bundleresources/requesting-authorization-for-media-capture-on-macos).
8. Apple — [Accessing files from the macOS App Sandbox](https://developer.apple.com/documentation/security/accessing-files-from-the-macos-app-sandbox).
9. Apple — [Developer ID](https://developer.apple.com/developer-id/).

### Phụ lục A. Thuật ngữ

- **Beat:** bản nhạc instrumental, được **phát nguyên bản**.
- **BPM:** beats per minute, tốc độ phách. `sourceBPM` là metadata gốc; `practiceBPM` là nhịp bóng/lưới.
- **Bar:** ô nhịp 4/4 gồm bốn phách trong Reo Vần 1.0.
- **Downbeat:** điểm đầu phách 1/bar 1 được chọn để bắt đầu luyện.
- **Half-time:** cách **đếm bóng chậm bằng một nửa** source tempo, không thay đổi audio.
- **Word Pack:** bộ từ/cụm từ cho một ngôn ngữ/chủ đề/độ khó.
- **Rhyme Family:** nhóm từ có mối quan hệ vần đã được định nghĩa/kiểm duyệt.
- **Fill Mode:** mức hiện/ẩn từ gợi ý trên các vị trí của scheme.
- **Session Clock:** nguồn thời gian duy nhất dùng cho bar, beat và animation.
- **Vocal-only:** file chỉ ghi kênh microphone, không chèn luồng nhạc từ ứng dụng.
- **CC0/CC BY:** loại quyền nội dung, phải kiểm tra đúng tác giả/quyền sở hữu và nghĩa vụ ghi công.
- **Open Source/Apache 2.0:** quyền phần mềm, **không tự động bao gồm quyền của beat hay artwork**.

### Phụ lục B. Những quyết định từ bản Antigravity cũ đã loại bỏ có chủ đích

| Bản web/Antigravity trước | Bản macOS 4.0 |
|---|---|
| React/Vite, SPA, localStorage, IndexedDB | SwiftUI native, UserDefaults, SQLite, Application Support |
| Skia Canvas 120 FPS bắt buộc | Canvas/native renderer, mục tiêu 60 FPS; audio-led timing |
| 5 modes (Pass the Mic, Challenge...) | 2 modes; duration và Endless là thuộc tính phiên |
| 9 rhyme templates | 4 mẫu cốt lõi, lặp block 4 bars |
| 16 mascot images | Không bắt buộc mascot; logo và icon riêng |
| Ghi camera/video, mixer vocal+beat | Vocal-only recorder, không video/mixer |
| Latency cộng mic+Bluetooth cứng | Audio clock mapping + manual visual correction có dấu |
| “100% tính năng đã hoàn thành” đánh dấu `[x]` | Toàn bộ là tiêu chí cần triển khai và kiểm thử, không giả kết quả |

**Kết thúc đặc tả macOS 4.0.**
