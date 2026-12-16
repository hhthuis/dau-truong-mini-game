# Sumo Bumpers trong giải mini game

Sumo được host chọn trong cấu hình giải như các game khác. Người chơi dùng mã
phòng, tên và phiên đăng nhập hiện có; không có phòng Sumo hoặc đăng nhập riêng.

## Luật

- Không có bot. Tối đa 30 người đủ điều kiện cùng một sân.
- Người sống cuối một lượt được 1 điểm; hòa không cộng điểm.
- Đạt 3 điểm: AN TOÀN, ghi nhận thời gian / thứ tự hoàn thành vào SQLite và không
  tham gia các lượt Sumo tiếp theo. Người đó vẫn được xem trận.
- Những người còn lại tiếp tục cho đến khi đủ số suất host cấu hình.
- Khi đủ suất, sân dừng. Người chưa đạt 3 điểm hiển thị BỊ LOẠI.
- Host chốt vòng và mở game kế tiếp theo luồng giải có sẵn.
- Hết thời gian mà chưa đủ suất: tạm dừng, chờ host gia hạn; giữ nguyên điểm,
  người đã an toàn và trạng thái sân. Host có thể kết thúc giải sớm như trước.

## Thành phần

- `catalog.ts`, `m4.ts`, protocol: game key `sumo-bumpers`, sân cố định, mục tiêu 3 điểm.
- Migration `008_add_sumo_bumpers.sql`: bổ sung game vào SQLite, giữ dữ liệu cũ.
- `Tournament`: một mô phỏng chung cho mỗi attemptId; đầu vào dùng danh tính và
  socket đã xác thực của giải. Người ngoài vòng / đã an toàn không được điều khiển.
- Socket hiện có: `sumo.input`, `sumo.snapshot`, `sumo.event`, `sumo.sync`.
  Không sử dụng namespace hoặc token Sumo riêng.
- `TournamentSumoStage`: chỉ nhúng khung game vào màn đang thi. Giữ renderer,
  hình ảnh, vật lí và điều khiển từ upstream MIT; máy chủ quyết định kết quả.
- Vật lí 30 bước/giây, trạng thái khoảng 15 lần/giây; dự đoán nhân vật mình,
  hiệu chỉnh theo server và nội suy nhân vật khác.
- Các gói đầu vào mang attemptId, lượt và inputEpoch để bỏ lệnh cũ sau gia hạn.

## Chạy và kiểm tra

Dùng hướng dẫn `.env` trong README, rồi `npm run dev`. Host mở `/host`, chọn
**Sumo Bumpers**, chọn thời lượng và số suất, sau đó mở phòng như thường lệ.

`npm run prepare:sumo` tạo asset từ source upstream. `npm run build` chạy bước
này tự động. Giấy phép MIT và commit gốc nằm trong `third-party/sumo-bumpers`.

Kiểm tra luật / luồng giải:

    node --import tsx --test tests/integration/sumo.test.ts tests/integration/sumo-tournament.test.ts

Kiểm tra giao diện host và ba trình duyệt người chơi trên bản production:

    npm run build
    npm run test:e2e:sumo

Bài e2e tự mở server / SQLite tạm, chọn Sumo trong cấu hình host, vào phòng giải
bằng ba phiên thật, kiểm tra AN TOÀN / BỊ LOẠI và chuyển sang game kế tiếp.
Không cần key dịch vụ Multiplayer Agent. Khi server khởi động lại giữa trận,
luồng INTERRUPTED / host mở lượt lại của giải được áp dụng; không khôi phục vật lí
đang chạy từ SQLite. Việc đo tải 30 người thật chưa được thực hiện.

## Kết quả kiểm tra

- 39/39 test tích hợp chạy qua, gồm migration, các game cũ và luồng Sumo.
- E2E trên bản production: host chọn Sumo trong cấu hình, ba phiên người chơi vào
  phòng giải, bàn phím đi qua socket giải, người đạt 3 điểm rời các lượt sau,
  đủ hai suất thì dừng, host chốt và chuyển sang game tiếp theo.
- TypeScript, build web/server và smoke test bản build đều chạy qua.
- Chưa thực hiện đo tải 30 người thật.
