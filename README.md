<div align="center">
  <img src="src/assets/app-icon.png" width="116" height="116" alt="Icon OpenRhythm — tai nghe và nốt nhạc" />
  <h1>OpenRhythm · Reo Vần</h1>
</div>

Reo Vần giúp bạn luyện rap theo beat hoặc metronome, tập giữ nhịp và tìm vần tiếng Việt hoặc tiếng Anh. Bạn có thể ghi riêng giọng qua mic và xem lại kết quả sau mỗi buổi luyện.

[**Dùng bản web**](https://openrhythm.teakay1311.workers.dev/)

Bản web lưu beat nhập, bộ từ, phiên luyện và bản thu trong trình duyệt tại địa chỉ trên. Mỗi trình duyệt có dữ liệu riêng.

[**Tải bộ cài macOS (.dmg)**](https://github.com/teakay1311/OpenRhythm/releases/latest/download/OpenRhythm-4.0.0-universal.dmg) · [Ghi chú phiên bản](https://github.com/teakay1311/OpenRhythm/releases/latest)

Mở DMG và kéo **Reo Vần** vào **Applications**. Bộ cài Universal chứa bản cho Apple Silicon và Intel, yêu cầu macOS 14 trở lên. Bản 4.0.0 ký ad hoc và chưa notarize.

<img src="docs/openrhythm-macos.png" alt="Giao diện Reo Vần trên macOS với thư viện beat và tùy chọn luyện tập" width="900" />

[Ảnh màn luyện theo nhịp](docs/openrhythm-gameplay.png)

## Chạy bản Web từ mã nguồn

Với Node.js 22.12 trở lên, chạy `npm ci --include=optional` rồi `npm run dev`. Có thể dùng Bun 1.3.14 với `bun install --frozen-lockfile` và `bun run dev`. Nếu cấu hình npm có `omit=optional`, bỏ thiết lập đó khi cài bằng Bun để Vite và TypeScript có đủ gói nhị phân theo nền tảng.

## Giấy phép

Mã nguồn dùng [Apache License 2.0](LICENSE). Beat và bộ từ đi kèm dùng CC0 1.0.
