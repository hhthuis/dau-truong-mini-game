# Chơi thử và nghiệm thu M4

Trạng thái: **chưa chạy với người thật**. Kịch bản này dùng để kiểm tra giải năm vòng trước khi đánh dấu ô M4 cuối trong [pipeline.md](../pipeline.md). Các kiểm tra tự động đã chạy riêng; không thay cho cảm nhận độ khó và thao tác trên thiết bị thật.

## Chuẩn bị

1. Dùng Node 24, cài đặt và chạy theo [README](../README.md). Dùng `GAME_ENV=demo` cho buổi thử, không dùng dữ liệu giải thật.
2. Cần một host và ít nhất hai người chơi. Một người dùng máy tính với chuột, một người dùng điện thoại có màn rộng khoảng 360–390 px trên cùng Wi-Fi. Mỗi người mở một phiên trình duyệt riêng; ghi lại loại máy, trình duyệt và kích thước màn.
3. Host mở `/host`, chọn mẫu **5 vòng**, sức chứa bằng số người thử, và nhập toàn bộ cấu hình trước khi mở phòng. Mẫu hiện tại: Lights Out Dễ 90 giây, Lật thẻ nhớ Dễ 90 giây, Water Sort Vừa 150 giây, Jigsaw Vừa 150 giây, Trượt khối Khó 210 giây. Giữ ít nhất hai suất đi tiếp ở vòng 1–4, vòng cuối một Quán quân.
4. Ghi mã phòng, cấu hình mức/màn, thời lượng, suất và thời điểm bắt đầu. Người chơi vào phòng trước khi host bắt đầu. Thử thêm một phiên sau khi phòng đã bắt đầu để xác nhận không được vào; người đang chơi tải lại trang phải được kết nối lại.

## Chạy năm vòng

Mỗi vòng, hai người cùng kiểm tra nhận đúng một bàn/màn, mức khó và đồng hồ chung. Người dùng chuột và người dùng điện thoại đều thực hiện ít nhất vài nước đi. Ghi thời gian hoàn thành thực tế, số lần thao tác lỗi, chỗ phải hỏi cách chơi và tình trạng chữ/nút ở 360 px.

| Vòng | Thao tác cần thử | Quan sát cần ghi |
|---|---|---|
| 1 · Lights Out | Bấm ô bằng chuột và cảm ứng; tải lại trang giữa vòng. | Bàn và tiến độ giữ nguyên; không có tràn ngang. |
| 2 · Lật thẻ nhớ | Lật hai thẻ khác nhau rồi thử thẻ thứ ba trước khi úp lại; mất kết nối và vào lại. | Thẻ thứ ba bị khóa; mặt thẻ chưa mở của người khác không lộ; bàn riêng giữ nguyên. |
| 3 · Water Sort | Chọn ống nguồn/đích bằng chạm; thử rót sai; dùng **Chơi lại** nếu có. | Rót sai không đổi bàn; chơi lại trở về cùng đề và đồng hồ không đặt lại. |
| 4 · Jigsaw | Kéo thả bằng chuột; trên điện thoại chọn mảnh rồi chọn ô; thử ô sai. | Mảnh sai không dính; ô đúng dính; tranh mẫu và khay mảnh đọc được ở 360 px. |
| 5 · Trượt khối | Kéo khối bằng cảm ứng và dùng nút mũi tên; thử kéo qua khối cản; đưa khối mục tiêu ra cửa. | Khối không xuyên vật cản; nước đi hợp lệ được ghi; chỉ người hoàn thành đúng được xếp hạng. |

Khi một vòng hết giờ mà chưa đủ người hoàn thành để chốt suất, host gia hạn và kiểm tra bàn, tiến độ, thứ tự hoàn thành cùng đồng hồ tiếp tục đúng. Host chốt từng vòng, kiểm tra người được đi tiếp, rồi mở vòng sau. Sau vòng 5, đối chiếu Quán quân và lịch sử host.

## Ghi kết quả

Tạo một bản ghi cho mỗi người và vòng theo mẫu: `thiết bị · trình duyệt · vòng · mức/màn · thời gian cấu hình · thời gian hoàn thành hoặc chưa xong · số lỗi thao tác · vấn đề hiển thị · đề xuất thời lượng/độ khó`.

M4 được nghiệm thu khi giải năm vòng hoàn thành trên máy tính và điện thoại thật, người chơi hiểu và thao tác được từng game, suất và kết quả đúng, đồng thời các vấn đề phát hiện đã được sửa hoặc ghi quyết định chấp nhận. Cập nhật lại thời lượng/mức trong danh mục nếu kết quả chơi thử cho thấy cấu hình hiện tại không phù hợp; chạy lại kiểm tra tự động sau thay đổi.
