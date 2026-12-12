# GAME · Kế hoạch triển khai

Kế hoạch thực hiện từ thư mục chỉ có đặc tả đến bản web tổ chức giải trên localhost và mạng nội bộ. Luật thi, màn hình và phạm vi bàn giao theo [bản đặc tả GAME](GAME_Dac_ta_va_ke_hoach_trien_khai.md). M0 đã hoàn thành phần thiết kế trong [hồ sơ M0](docs/m0.md) và [bản phác tương tác](docs/m0-preview.html). M1 đã triển khai và kiểm chứng cài sạch trên Windows ổ C hỗ trợ junction. M2 đã triển khai và kiểm chứng tự động; cần diễn tập trên điện thoại thật qua LAN. M3–M7 chưa hoàn thành. Chi tiết chạy và giới hạn ổ D nằm trong [README](README.md).

## 1. Phạm vi và luật dùng để nghiệm thu

| Hạng mục | Hành vi cần triển khai |
|---|---|
| Phòng | Mỗi thời điểm có một giải hoạt động. Host có phiên riêng. Tối đa 3.000 suất người chơi. Người mới vào bằng mã phòng 6 ký tự và tên khi phòng đang chờ và còn suất. Khóa đăng ký ngay khi host bắt đầu đếm ngược vòng 1. |
| Cấu hình | Host chọn 1–12 vòng, có mẫu 5 và 7 vòng để tham khảo. Với mỗi vòng, host chọn game, mức Dễ/Vừa/Khó, thời lượng và số suất; hệ thống tự gán màn hợp lệ theo mức. Host xác nhận toàn bộ cấu hình trước khi mở phòng. Vòng loại có tối thiểu 2 suất cấu hình. Vòng cuối xác định 1 quán quân. |
| Xét đi tiếp | Số suất thực tế bằng số host nhập, tối đa bằng số người đủ điều kiện khi khóa danh sách vòng. Chặn mở vòng loại khi danh sách dưới 2 người. Xếp người hoàn thành hợp lệ theo thời điểm máy chủ nhận nước cuối, dùng thứ tự nhận để phân hạng khi bằng thời gian. Người chưa hoàn thành không được cấp suất. |
| Hạn giờ | Host có thể tăng hoặc giảm thời gian khi vòng đang mở. Khi hết hạn ở vòng loại, nếu có từ 2 người hoàn thành thì chốt theo số suất tối đa đã công bố. Nếu có 0–1 người hoàn thành thì chuyển sang chờ host gia hạn. Khi gia hạn, giữ nguyên bàn, kết quả tạm và danh sách thi. Khoảng chờ không tính vào thời gian hoàn thành và máy chủ từ chối nước đi trong khoảng đó. |
| Kết nối lại | Cùng trình duyệt và hồ sơ trình duyệt khôi phục phiên, bàn và thành tích. Mất mạng cá nhân không làm mất suất hay dừng đồng hồ. Mỗi phiên có tối đa một kết nối điều khiển. Nếu vòng đã chốt, phiên quay lại nhận kết quả hiện tại. |
| Chung kết | Người hoàn thành hợp lệ nhanh nhất là quán quân. Nếu không ai hoàn thành, host chọn thi lại với đề mới hoặc kết thúc giải không có quán quân. Kết thúc sớm trước chung kết cần xác nhận. |
| Gián đoạn hệ thống | Nếu quá trình điều hành mất trạng thái bàn, đánh dấu lượt gián đoạn. Giữ nguyên kết quả đã chốt. Host có thể mở lượt khác với đề mới và danh sách đủ điều kiện trước sự cố. |

Ví dụ nghiệm thu về gia hạn. Host đặt 10 suất, có 1 người hoàn thành lúc hết giờ. Vòng chuyển sang chờ gia hạn. Sau khi host gia hạn, nếu có 7 người hoàn thành lúc hết hạn mới thì 7 người đi tiếp. Mốc 2 là số người tối thiểu để chốt vòng loại. 10 là số suất tối đa host đã cấu hình.

## 2. Thứ tự triển khai

| Mốc | Phụ thuộc | Kết quả cần có trước khi qua mốc |
|---|---|---|
| M0 · Luật và thiết kế | Đặc tả | Bảng chuyển trạng thái, hợp đồng thông điệp, luồng màn hình và dữ liệu kiểm thử tham chiếu. |
| M1 · Nền dự án | M0 | Cài từ thư mục sạch, chạy web và máy chủ, tạo cơ sở dữ liệu demo và chạy kiểm tra tự động. |
| M2 · Giải hai vòng | M1 | Giải Lights Out từ tạo phòng đến công bố quán quân. Kiểm chứng gia hạn và kết nối lại. |
| M3 · Đo tải lõi | M2 | Đo tới 3.000 phiên trên một phòng, đối chiếu kết quả và xử lý nút thắt trước khi mở rộng danh mục. |
| M4 · Giải năm game | M3 | Người thật chạy một giải 5 vòng trên desktop và điện thoại. |
| M5 · Đủ 12 game | M4 | Mỗi game dùng được các màn hoặc chức năng tạo màn từ source đã tích hợp, có giao diện hoàn chỉnh và ca kiểm thử riêng. |
| M6 · Vận hành và phục hồi | M5 | Chạy bản build trong LAN, diễn tập sự cố và kiểm tra khôi phục dữ liệu. |
| M7 · Nghiệm thu và bàn giao | M6 | Hoàn tất diễn tập 5 và 7 vòng, đo hiệu năng trên bản bàn giao và lưu bằng chứng. |

### M0 · Luật, trạng thái và màn hình

- [x] Mô tả riêng vòng đời giải, lượt thi và phiên người chơi. Sơ đồ chính của giải đi từ Nháp → Phòng chờ → Đếm ngược → Đang thi → Kết quả vòng → vòng kế hoặc Kết thúc. Bổ sung nhánh Chờ gia hạn → Đang thi và Gián đoạn → Thi lại hoặc Kết thúc. Phân biệt trạng thái chờ gia hạn với kết quả đã chốt.
- [x] Với mỗi chuyển trạng thái, ghi tác nhân, điều kiện, dữ liệu cần lưu, thông điệp phát và lỗi trả về. Viết ví dụ cho 0, 1, 2 người hoàn thành vòng loại, ít người hơn số suất, bằng thời gian, hết giờ đúng mốc và chung kết không có người hoàn thành.
- [x] Phác bố cục desktop và điện thoại cho trang nhập mã, phòng chờ, chuẩn bị, bàn chơi, chờ gia hạn, kết quả cá nhân, chế độ xem, cấu hình và bảng điều hành host. Chuẩn hóa thông báo khi phòng đầy, khóa, mất mạng, khôi phục và bị loại.
- [x] Định nghĩa ba mức Dễ/Vừa/Khó chung và cách ánh xạ màn hoặc tham số tạo màn của mỗi source vào các mức đó. Xác định cách chọn một màn khác cùng mức khi cần thi lại. Ở M0 ghi yêu cầu tích hợp, chưa phải tự thiết kế đề. Dùng một màn thử để kiểm tra đồng hồ, cách hiển thị mức khó, suất và thao tác trên màn 360 px.

Đầu ra và kiểm tra nằm trong [hồ sơ M0](docs/m0.md). Ánh xạ số cụ thể cho 11 game chưa khảo sát source sẽ được xác nhận tại M4/M5 theo tiêu chí đã ghi. M1 bắt đầu từ hợp đồng dữ liệu và giao thức của M0.

### M1 · Nền dự án và lệnh chạy

- [x] Tạo npm workspace với `apps/web` (React, TypeScript, Vite), `apps/server` (Node.js, TypeScript, HTTP và Socket.IO), `packages/protocol` và `packages/game-rules`. Tạo `content/levels`, `content/assets`, `db/migrations`, `tests/integration`, `tests/e2e` và `tools/load`.
- [x] Chọn một phiên bản Node được hỗ trợ, ghi trong README và cấu hình môi trường, khóa dependency bằng lockfile. Cấu hình `.env.example` cho cổng, địa chỉ lắng nghe, tệp SQLite và bí mật host. Tách cơ sở dữ liệu demo, kiểm thử, tải và vận hành.
- [x] Tạo migration cho giải, người chơi, vòng, lượt thi, danh sách người thi, kết quả và lịch sử lệnh host. Đặt khóa ngoại, khóa duy nhất cho một kết quả mỗi người mỗi lượt và ràng buộc chỉ một giải hoạt động. Migration chạy lại an toàn và seed demo có thể lặp trên cơ sở dữ liệu demo.
- [x] Tạo web mặc định tại `/` và `/host`, endpoint trạng thái máy chủ và proxy HTTP/WebSocket trên cùng origin. Mặc định phát triển dùng web cổng 5173 và server cổng 3001. Tạo CI trên mã nguồn cho cài đặt bằng lockfile, kiểm tra kiểu, test và build. E2E nền M1 tự dựng server/Vite và kiểm tra proxy trước khi chạy luồng mô phỏng.
- [x] Kiểm tra một lần cài sạch trên Windows. Xác nhận cả hai trang, endpoint trạng thái, môi trường test và bản build hoạt động theo README.

Kiểm chứng M1 dùng Node 24.24.0 trên Windows trong bản sao sạch ở ổ C. `npm ci`, typecheck/build, 8 test tích hợp, 140 tổ hợp giao diện và HTTP/WebSocket qua Vite proxy đã đạt. Migration/seed chạy hai lần, bản build chạy được cùng origin, web/server dừng và nhả cổng sau yêu cầu tắt. Workflow CI đã tạo, lần chạy trên GitHub còn chờ push. Ổ D trong phiên này từ chối tạo junction npm workspace (`EISDIR`), vì vậy chưa xác nhận `npm ci` thành công trực tiếp tại D:\UIT\GAME. Phần điều hành giải và đăng nhập host thật đã được triển khai ở M2.

### M2 · Giải Lights Out xuyên suốt

- [x] **Host và phòng.** Xác thực host, tạo nháp, lưu cấu hình có phiên bản, kiểm tra game, mức khó, màn, thời lượng và số suất của mọi vòng trước khi mở phòng. Với yêu cầu vào phòng, kiểm tra trạng thái, sức chứa và cấp suất trong cùng thao tác. Lặp `requestId` trả lại kết quả đã cấp cho cùng phiên hợp lệ. Tên trùng có hậu tố hiển thị và ID riêng.
- [x] **Phiên trình duyệt.** Lưu định danh phiên trên cùng hồ sơ trình duyệt, máy chủ lưu dạng băm và xác thực khi nối lại. Đồng bộ từ snapshot riêng gồm trạng thái, bàn đã lọc, `attemptId` và số thứ tự nước đi cuối đã xử lý. Khôi phục sau tải lại hoặc thay socket, chặn kết nối điều khiển trùng. Kiểm tra cả trường hợp đã mất phản hồi cho nước đi cuối.
- [x] **Luật và bàn chơi.** Tích hợp Lights Out với ba mức Dễ/Vừa/Khó. Mỗi mức có ít nhất hai màn có sẵn hoặc được tạo bằng chức năng của source game và kiểm tra chúng có thể hoàn thành. Khóa mức, màn, luật và nguồn ngẫu nhiên theo lượt. Máy chủ xử lý `game.move` theo `attemptId`, `seq` và quyền phiên. Hỗ trợ gửi lặp, trả lỗi thiếu thứ tự và đồng bộ trước khi tiếp tục. Máy khách chỉ gửi hành động, máy chủ tính tiến độ và kết quả.
- [x] **Giờ và gia hạn.** Đóng dấu thời gian và thứ tự ngay khi server nhận thông điệp đầy đủ. Dùng đồng hồ đơn điệu để tính thời lượng. Xử lý nước đi hợp lệ đã nhận trước mốc đóng trước khi chốt, kể cả khi hàng đợi xử lý trễ. Thay hạn phải có phiên bản để bộ hẹn giờ cũ không tác động. Sau khi chờ gia hạn, lưu mốc mở lại và thời gian tạm dừng. Đồng bộ phiên bản cửa sổ nhận nước đi và bỏ nước chưa gửi thuộc cửa sổ cũ khi mở lại.
- [x] **Kết quả.** Lưu mốc hoàn thành không trùng. Chốt thứ hạng, suất và trạng thái lượt trong cùng giao dịch. Vòng tiếp theo lấy danh sách đã chốt. Phát top 10 và tổng số hoàn thành theo nhịp khoảng 1 giây. Gửi kết quả cá nhân và bàn chơi qua kênh riêng. Cho người bị loại xem ở chế độ chỉ đọc.
- [x] **Luồng thao tác.** Host xem dữ liệu tạm, điều chỉnh giờ, gia hạn, chốt, chuyển vòng và công bố kết quả. Người chơi thấy đếm ngược, bàn, tiến độ, thông báo đang kết nối lại, chờ gia hạn, kết quả vòng và kết quả giải. Host reload vẫn thấy trạng thái đang điều hành.
- [x] **Bài chạy M2.** Một host và ba người chơi vào giải hai vòng thật. Host đặt 2 suất vòng đầu. Thiết bị thứ tư thử vào sau khi đếm ngược bắt đầu. Một người tải lại trang giữa vòng. Chỉ một người hoàn thành trước hạn để buộc chuyển sang chờ gia hạn. Gia hạn trên cùng đề, đối chiếu đúng hai suất sau khi chốt, chạy chung kết và kiểm tra lại kết quả sau khi tải lại trang host.

Kiểm chứng tự động M2: 14 bài test tích hợp, 140 tổ hợp giao diện và luồng trình duyệt với một host cùng ba phiên người chơi độc lập. Luồng này bao gồm vào muộn, tải lại và kết nối lại, gia hạn, hai suất đi tiếp, quán quân và host tải lại. Các bài test còn kiểm tra lỗi ghi SQLite lúc chốt, phục hồi sau khi khởi động lại và bàn Khó 7×7 trên màn 360 px. Trước khi tổ chức sự kiện, cần diễn tập trên ba điện thoại thật qua mạng LAN. Mục tiêu đo tải 3.000 người thuộc M3.

### M3 · Đo tải trước khi mở rộng game

- [x] Tạo bot Socket.IO cho Lights Out qua API cấp suất và giao thức thi thật. Dùng chuỗi nước đi có lời giải để tạo nhóm chưa xong và nhóm hoàn thành đồng thời. Bộ đo tự tạo server và SQLite riêng trên localhost, hỗ trợ 2–3.000 phiên.
- [ ] Chạy 100 → 500 → 1.500 → 3.000 phiên, thêm lượt xin suất thứ 3.001, kết nối lại trong lúc phòng đầy và thử vào muộn. Giữ một phần người bị loại tiếp tục nhận cập nhật khi vào các vòng sau.
- [ ] Đo tải từ chờ đến chốt. Ghi số nước đi/giây thực nhận, độ trễ xác nhận, đổi hạn, bảng hạng, thời gian chốt, CPU, RAM, độ trễ vòng lặp Node, băng thông, lỗi và kết nối rơi. Dùng dấu thời gian và thứ tự nhận xuất từ máy chủ để tính danh sách kết quả tham chiếu độc lập.
- [ ] Đo trước khi tối ưu. Kiểm tra hàng đợi nước đi, thời gian ghi SQLite, kích thước thông điệp, số lần phát toàn phòng và thời gian xử lý khi chốt. Chạy lại kịch bản bị lỗi sau khi sửa. Qua mốc khi đạt ngưỡng áp dụng ở mục 5 với Lights Out.

Bước đo đầu M3 đã chạy 100, 500, 1.500 và 3.000 phiên localhost với hai người hoàn thành. Sau tối ưu cấp suất, lần chạy 3.000 phiên mất 32 giây để vào phòng, p95 cấp suất 319 ms, p95 nước đi 171 ms trên 12 mẫu và lần chốt chậm nhất 540 ms. Đợt 100 người hoàn thành cùng lúc trong phòng 500 người cho p95 nước đi 643 ms sau tối ưu, vẫn vượt ngưỡng 250 ms. Kết quả và giới hạn mẫu nằm trong [báo cáo đo tải](tools/load/results-2026-12-09.md). Các ô M3 còn mở vì chưa đo đợt nước đi dồn ở mức 3.000, máy tạo tải tách riêng, đối chiếu toàn bộ kết quả với SQLite và diễn tập mạng địa điểm.

### M4 · Giải năm game

- [x] Chuẩn hóa điểm tích hợp dựa trên Lights Out. Mỗi game cung cấp kiểu hành động, tạo bàn từ đề, lọc dữ liệu theo quyền, áp nước đi, tính tiến độ, kiểm tra thắng và hiển thị bằng chuột/cảm ứng. Luật nhận đồng hồ hoặc hạt giống qua tham số khi cần.
- [x] Thêm Lật thẻ nhớ, Water Sort, Jigsaw và Trượt khối mở đường theo bảng mục 4. Ánh xạ màn hoặc tham số tạo màn của source thành ba mức Dễ/Vừa/Khó bắt buộc, kiểm tra khả năng hoàn thành và thêm hướng dẫn tiếng Việt.
- [ ] Chạy một giải 5 vòng với người thật, kiểm tra chọn mức và màn từng vòng, hiển thị tiến độ, quota khóa sau khi mở phòng và khả năng thao tác bằng chuột/cảm ứng. Điều chỉnh phân mức và thời lượng theo lần chơi thử.

Đã chạy giải 5 vòng tự động qua Socket.IO thật với hai phiên người chơi, xác thực kết quả và Quán quân. Water Sort hiện sinh bàn 4 lớp theo seed cho mỗi lượt, dùng 4/6/8 chai màu và 2 chai trống; có đề dự phòng được solver kiểm chứng. Kiểm tra thêm che mặt thẻ riêng từng người, khôi phục bàn sau mất kết nối, gia hạn đúng bàn và đồng hồ, chơi lại Water Sort giữ nguyên đề và hạn giờ, thi lại tạo đề khác. 120 tổ hợp giao diện M4 (4 game × 3 độ khó × 5 kích thước × sáng/tối) đã qua Chrome, không tràn ngang và vùng chạm tối thiểu 44 px; có kiểm tra kéo bằng cảm ứng ở 360 px. [Kịch bản chơi thử M4](docs/m4-playtest.md) ghi cách nghiệm thu với người thật. Chưa đánh dấu hoàn thành M4 cho đến khi chạy thử và hiệu chỉnh độ khó/thời lượng.

### M5 · Hoàn thành 12 game

- [ ] Thử nghiệm sớm mô hình tọa độ logic, va chạm và quy tắc làm tròn của Tangram và Bắn bóng màu. Đối chiếu hiệu ứng giao diện với trạng thái máy chủ bằng cùng chuỗi hành động mẫu. Chốt mô hình trước khi tích hợp UI đầy đủ cho hai game.
- [ ] Thêm Mahjong Solitaire, Tangram, Sokoban, Nối chấm cùng màu, 2048, Bắn bóng màu và Sudoku. Mỗi game có ba mức Dễ/Vừa/Khó và đi qua cùng giao thức, xếp hạng, kết nối lại và kiểm tra quyền thi như Lights Out.
- [ ] Với game có chơi lại trong vòng, kiểm tra cờ cấu hình, màn và quy luật ngẫu nhiên giữ nguyên, đồng hồ chung tiếp tục chạy. Kiểm tra màn lấy từ source có thể hoàn thành bằng lời giải hoặc cách kiểm định phù hợp với game. Sudoku cần đúng một lời giải. Giữ dữ liệu bí mật ở phía máy chủ.
- [ ] Kiểm kê nguồn và tài nguyên của cả 12 game. Kiểm tra xoay màn hình, tab nền, chữ lớn, chiều rộng 360 px và chế độ sáng/tối. Kiểm tra khả năng chơi toàn bộ bằng chuột và bằng cảm ứng. Màu có ký hiệu đi kèm ở các game cần phân biệt màu.

### M6 · Vận hành, bảo mật và phục hồi

- [ ] Hoàn thiện dashboard host với bộ lọc theo tên/ID, phân trang, số đang chơi/hoàn thành/mất kết nối và lịch sử chỉnh giờ, chốt, thi lại. Kiểm tra các nút điều hành theo trạng thái và khả năng sử dụng trên điện thoại.
- [ ] Hoàn thiện tiếp quản phiên host hợp lệ sau khi mất mạng. Khi tiến trình khởi động lại, tải các lượt đã chốt từ SQLite. Nếu bàn của lượt đang diễn ra không còn đầy đủ, đánh dấu gián đoạn, lưu lý do và cho host thi lại đúng danh sách với `attemptId` và đề mới. Chốt dữ liệu đã lưu trước khi thông báo thành công.
- [ ] Kiểm tra phân quyền theo phiên cho mọi kênh. Giới hạn kích thước/tần suất yêu cầu theo game, kiểm tra schema lúc nhận, lọc token, lời giải và mặt bài chưa lật khỏi payload công khai và bản build của web. Lưu nhật ký thao tác host theo `commandId` và phiên bản để đối chiếu, kiểm tra yêu cầu gửi lặp hoặc thuộc lượt cũ.
- [ ] Cung cấp lệnh chạy bản build cùng origin cho localhost/LAN và tài liệu cấu hình địa chỉ, cổng, tường lửa và WebSocket. Cung cấp lệnh hoặc quy trình sao lưu SQLite nhất quán, thử khôi phục vào tệp riêng. Diễn tập mất mạng từng máy, sự cố diện rộng, mất tiến trình và lỗi lưu lúc chốt.

### M7 · Nghiệm thu và bàn giao

- [ ] Dựng lại bản phát hành từ mã nguồn sạch, chạy đủ kiểm tra kiểu, test, E2E và build. Kiểm tra các màn hoặc chức năng tạo màn đã tích hợp, ghi nhận nguồn và giấy phép, kiểm chứng khả năng hoàn thành.
- [ ] Diễn tập đủ một giải 5 vòng và một giải 7 vòng. Dùng chuột, điện thoại thật và trang host. Bao phủ gia hạn, vào muộn, tải lại trình duyệt, người bị loại theo dõi và kết quả giữ nguyên sau khi tải lại.
- [ ] Chạy tải 3.000 phiên trên bản build với cả game có thao tác dồn hoặc xử lý nặng. Lưu đầu vào, cấu hình, phiên bản và kết quả. Khi chưa đạt ngưỡng, xử lý nguyên nhân và lặp lại kịch bản liên quan trước khi ghi đạt.
- [ ] Bàn giao mã nguồn, lockfile, migration, README, hướng dẫn host, các màn hoặc chức năng tạo màn đã tích hợp, ghi nhận nguồn, báo cáo tải và biên bản diễn tập. Ghi số thiết bị thật đã thử và địa điểm/mạng đã đo để xác định phạm vi nghiệm thu LAN.

## 3. Hợp đồng kỹ thuật cần giữ qua các mốc

| Biên | Yêu cầu |
|---|---|
| Trình duyệt ↔ máy chủ | Có schema cho thông điệp vào/khôi phục phòng, lệnh host, nước đi, phản hồi, snapshot và thông báo trạng thái. Snapshot có phiên bản. Khi bỏ lỡ thông điệp hoặc reconnect, lấy snapshot mới trước khi tiếp tục. |
| Thứ tự và thời gian | Dùng mốc bắt đầu bao gồm và hạn cuối loại trừ. Xếp hàng theo thứ tự server nhận cả nước đi lẫn lệnh chỉnh giờ/chốt. Gia hạn mới chỉ áp dụng sau khi lệnh hợp lệ được xử lý, không hợp thức hóa nước đi đến trong khoảng chờ. |
| Lệnh lặp và đồng thời | Lệnh host có `commandId`, phiên bản kỳ vọng và `attemptId` khi điều hành lượt. Nước đi có `seq` theo người và lượt. Phản hồi lại thao tác đã ghi khi nhận bản gửi lặp hợp lệ. Không áp lại thao tác hoặc cấp suất hai lần. |
| Lưu trữ | Giữ bàn đang thi và trạng thái kết nối trong RAM. SQLite lưu nháp, phiên, danh sách thi, mốc và kết quả. Hủy giao dịch nếu chốt lỗi. Mở vòng kế chỉ sau khi giao dịch trước đã thành công. |
| Bảng hạng và tài nguyên | Phát thông tin công khai gọn cho cả phòng. Tìm kiếm cả danh sách qua giao diện host phân trang. Tải trước tài nguyên chung khi chuẩn bị, chỉ phát trạng thái thi theo quyền. |

**Mặc định kỹ thuật của kế hoạch**. Dùng một tiến trình giữ trạng thái thi và một origin cho web/API/Socket.IO trong bản LAN. Khi tiến trình mất bàn thi, phục hồi bằng lượt mới theo đặc tả. Đối chiếu cấu hình máy với ngưỡng hiệu năng ở mục 5 bằng số đo từ M3 và M7.

## 4. Danh mục game và tiêu chí riêng

| Mốc | Game | Ca nghiệm thu riêng |
|---|---|---|
| M2 | Lights Out | Góc, cạnh, giữa đảo đúng số ô. Đề có lời giải và trạng thái ban đầu chưa thắng. |
| M4 | Lật thẻ nhớ | Máy chủ chỉ mở mặt thẻ hợp lệ. Chặn lật thẻ thứ ba và kiểm tra khoảng chờ úp thẻ. |
| M4 | Water Sort | Bảo toàn lượng nước và màu. Chặn đổ sai màu, đổ vào ống đầy hoặc chính ống nguồn. |
| M4 | Jigsaw | Bắt dính theo tọa độ logic, một mảnh mỗi ô. Đổi kích thước màn hình vẫn đặt đúng vị trí. |
| M4 | Trượt khối mở đường | Giới hạn theo trục, chặn xuyên khối và kiểm tra cửa thoát. |
| M5 | Mahjong Solitaire | Chặn quân bị đè hoặc kẹt hai bên. Có chuỗi dọn hết quân. |
| M5 | Tangram | Dùng đủ 7 mảnh, kiểm tra biên và diện tích chồng lấn. Chấp nhận nhiều cách ghép hợp lệ. |
| M5 | Sokoban | Chặn kéo thùng và đẩy hai thùng. Có cách chơi lại khi kẹt theo cấu hình vòng. |
| M5 | Nối chấm cùng màu | Đường liền qua các ô kề, không cắt nhau, nối đúng đầu và phủ toàn bàn. Cho sửa đường. |
| M5 | 2048 | Mỗi ô gộp tối đa một lần mỗi lượt. Nước không đổi bảng không sinh ô, cùng đầu vào cho cùng kết quả. |
| M5 | Bắn bóng màu | Góc chuẩn hóa cho kết quả nhất quán, kiểm tra phản xạ, gắn ô, xóa cụm và bóng mất liên kết. |
| M5 | Sudoku | Giữ nguyên ô đề, chứng minh lời giải duy nhất. Bảng đầy nhưng phạm luật chưa thắng. |

Với mỗi game, ưu tiên dùng source mở có sẵn màn chơi hoặc chức năng tạo màn, cùng luật, giao diện và tài nguyên phù hợp. Ghi repo, commit hoặc phiên bản, giấy phép, phạm vi sử dụng và nguồn tài nguyên. Ánh xạ dữ liệu của source vào ba mức khó chung theo kích thước, số thành phần, số bước cần giải hoặc tham số phù hợp với game, rồi xác nhận bằng lần chơi thử. Nếu source không có đủ màn phù hợp cho ba mức, tìm source khác hoặc dùng chức năng tạo màn đã có. Việc tích hợp cần chuyển dữ liệu màn vào giao thức của giải để mọi người trong vòng nhận cùng một màn, máy chủ xác thực hành động và có màn khác cùng mức khi thi lại. Kiểm tra màn chơi được và điều kiện thắng trước khi phát hành.

## 5. Kiểm thử và ngưỡng phát hành

| Lớp | Ca kiểm thử bắt buộc |
|---|---|
| Luật game và đồng hồ | Mỗi game có đủ ba mức Dễ/Vừa/Khó với màn giải được, đúng mức và cùng màn cho mọi người trong vòng. Kiểm tra lời giải mẫu, thao tác sai, chơi lại, ngẫu nhiên xác định, đúng hạn và sát hạn, giảm giờ, gia hạn nhiều lần, giữ nguyên thời gian của người đã hoàn thành trước lúc chờ gia hạn. |
| Tích hợp HTTP, Socket.IO và SQLite | Hai người tranh suất cuối, khôi phục khi phòng đầy, cả hai phía của thời điểm khóa phòng, tab điều khiển thứ hai, lệnh trùng hoặc cũ, nước đi trùng hoặc thiếu `seq`, máy chủ phản hồi chậm lúc chốt, lỗi giao dịch và thử chốt lại. |
| E2E và quyền hạn | Luồng M2 bằng nhiều phiên trình duyệt. Tải lại lúc đang thi và lúc chờ gia hạn. Kết nối lại sau khi đã chốt. Khôi phục ở trình duyệt khác bị từ chối. Người bị loại, khách vào muộn và người chơi thường bị chặn khi gửi thao tác ngoài quyền. |
| Thiết bị thật và phục hồi | Desktop, Android/iOS có sẵn, chiều rộng 360 px, cảm ứng, xoay màn hình, tab nền, mạng mất tạm thời, SQLite khôi phục từ bản sao và lượt thi lại sau khi mất tiến trình. Ghi thiết bị và phiên bản trình duyệt đã chạy. |
| Đo tải | Đủ 3.000 phiên người chơi cộng host. Bắt đầu với khoảng 1.500 thao tác/giây ở vòng đông nhất và điều chỉnh theo số đo người thật. Có đợt hoàn thành dồn, cập nhật hạn, ngắt/kết nối lại và nhiều giải liên tiếp để theo dõi RAM. |

- **Chính xác.** Không trùng kết quả, không sai suất, không tính nước đi ngoài thời gian thi và không cấp suất cho người vào muộn. Thứ hạng và suất đã chốt khớp cách tính tham chiếu và SQLite.
- **Độ trễ LAN.** p95 xác nhận nước đi ≤ 250 ms, phát thay đổi hạn ≤ 1 giây, hiển thị bảng hạng ≤ 2 giây. Đo xác nhận bằng khoảng từ gửi đến nhận tại client. Đo đổi hạn và bảng hạng từ sự kiện nguồn đến client áp dụng cập nhật, có đối chiếu đồng hồ khi đo giữa máy. Ghi p50/p95/p99, cỡ mẫu và lỗi bên cạnh ngưỡng đạt.
- **Báo cáo.** Ghi ngày, phiên bản mã, CPU/RAM/hệ điều hành/Node, máy tạo tải, mạng, game/đề, số phiên, nước đi/giây, CPU/RAM đỉnh, độ trễ vòng lặp, băng thông, thời gian chốt, sai lệch và kết luận. Ghi “Chưa đo” khi chưa chạy. Báo cáo tải bằng bot và biên bản thiết bị thật là hai bằng chứng riêng. Một giải dự kiến có 3.000 thiết bị thật cần kiểm tra Wi-Fi tại địa điểm.

## 6. Lệnh và hướng dẫn bàn giao

Các lệnh cần cung cấp từ thư mục gốc. Chỉ tạo `.env` từ mẫu ở lần thiết lập mới và điền bí mật host trước khi chạy. `seed:demo` trỏ tới dữ liệu demo riêng.

```powershell
npm ci
Copy-Item .env.example .env
npm run db:migrate
npm run seed:demo
npm run dev
```

```powershell
npm run typecheck
npm test
npm run test:e2e
npm run build
npm run start
npm run load -- --users 3000 --scenario tournament
```

- **Trước giải.** Kiểm tra bản build, SQLite, bản sao lưu, tài nguyên và màn khác có sẵn để thi lại. Kiểm tra địa chỉ LAN trên điện thoại thật. Host đăng nhập, nhập đủ số suất, xem trước cấu hình và chạy một vòng demo riêng.
- **Trong giải.** Công bố mã, bắt đầu sau khi kiểm tra danh sách người tham dự. Theo dõi hạn và số người hoàn thành. Nếu vòng chờ gia hạn, thông báo cho người chơi và đặt hạn mới. Nếu lỗi hệ thống làm gián đoạn lượt, kiểm tra danh sách trước sự cố rồi mở lượt mới với màn khác từ source đã tích hợp.
- **Sau giải.** Đối chiếu quán quân, danh sách đi tiếp và nhật ký host, sao lưu SQLite, lưu báo cáo cùng phiên bản bản build. Khi chuẩn bị giải khác, kiểm tra giải cũ đã kết thúc và dùng cơ sở dữ liệu riêng cho thao tác demo/thử tải.
