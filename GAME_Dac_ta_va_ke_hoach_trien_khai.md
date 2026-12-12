# GAME · Đặc tả website tổ chức giải mini game

**Bản thiết kế 1.0 · Tiếng Việt · Phạm vi triển khai đầu tiên: localhost và mạng nội bộ.**

Một quản trò tạo một phòng, chọn các vòng và mở mã tham gia. Tối đa 3.000 người dùng trình duyệt trên điện thoại hoặc máy tính để giải cùng một đề trên bàn riêng. Qua mỗi vòng, những người hoàn thành nhanh nhất giành suất đi tiếp. Quản trò chủ động điều hành đến khi công bố quán quân.

Tài liệu này là đầu vào để thiết kế, lập trình và nghiệm thu. Các ngưỡng hiệu năng là mục tiêu cần đo. Các lệnh chạy bên dưới là giao diện nhóm phát triển cần cung cấp trong mã nguồn.

Thiết kế M0 đã được cụ thể hóa trong [hồ sơ M0](docs/m0.md) với bảng chuyển trạng thái, giao thức, dữ liệu nghiệm thu và [bản phác tương tác](docs/m0-preview.html). Dùng hồ sơ này cho tên trường và quy tắc chi tiết khi triển khai M1/M2.

## 1. Phạm vi và các quyết định mặc định

| Đã chốt theo yêu cầu | Quyết định thiết kế đề xuất để triển khai |
|---|---|
| Một phòng hoạt động tại một thời điểm, khoảng 3.000 người | Giới hạn 3.000 suất người chơi, host dùng phiên riêng. Tạo phòng mới sau khi đã kết thúc phòng cũ. |
| Vào bằng mã phòng và tên, không cần tài khoản người chơi | Mã 6 ký tự dễ đọc. Tên 1–32 ký tự sau khi bỏ khoảng trắng hai đầu. Cấp ID riêng, thêm hậu tố hiển thị khi trùng tên. |
| Host chọn số vòng, game và độ khó | Có mẫu 5 và 7 vòng, có thể tự cấu hình 1–12 vòng hoặc lặp một game. Mỗi vòng chọn một trong ba mức Dễ, Vừa, Khó trước khi mở phòng; hệ thống tự gán màn hợp lệ theo mức. |
| Host quyết định số người đi tiếp mỗi vòng | Host nhập số suất đi tiếp cho tất cả các vòng trước khi mở phòng; sau khi mở phòng không sửa được. Các vòng trước chung kết cần ít nhất 2 suất, chung kết lấy 1 quán quân. |
| Giải cùng màn, xét thời gian hoàn thành | Cùng mức khó, phiên bản luật, bố trí, mục tiêu và điều kiện ngẫu nhiên. Mỗi vòng xét độc lập. |
| Có hạn giờ, được chỉnh khi đang chơi | Host thay đổi hạn cuối của vòng đang mở. Lưu ai đổi, thời điểm và hạn trước/sau. |
| Không cho người mới vào sau khi giải bắt đầu; người đã vào được kết nối lại | Khóa đăng ký từ lúc đếm ngược vòng 1. Suất đã cấp gắn với phiên trên cùng trình duyệt và không bị thu hồi chỉ vì mất kết nối; kết nối lại tiếp tục đúng bàn chơi và trạng thái của phiên đó. |
| Bảng hạng, thời gian, tiến độ trực tiếp | Công khai top 10 và số đã hoàn thành. Mỗi người thấy kết quả riêng. Host tra cứu toàn phòng. |
| Tiếng Việt, tối giản, màu tươi, có chế độ tối | Hai giao diện sáng/tối, thao tác chuột và cảm ứng. Không bắt buộc bàn phím khi chơi game. |

**Giới hạn nhận dạng.** Mã phòng và tên chỉ xác định một suất do máy chủ cấp. Trước khi khóa phòng, một người vẫn có thể dùng hai thiết bị đăng ký hai suất. Nếu ban tổ chức cần bảo đảm mỗi người thật đúng một suất, phương án bổ sung là mã dự thi dùng một lần. Bản đầu giữ cách vào phòng mà người dùng yêu cầu.

## 2. Thể thức, xếp hạng và vòng đời

### Tính số suất

Gọi N là số người đủ điều kiện tại lúc khóa danh sách của vòng. Host nhập số suất đi tiếp cố định cho mọi vòng trước khi mở phòng; không đổi cấu hình suất khi phòng đã mở. Suất thực tế của vòng không vượt quá N. Chọn theo thứ tự xếp hạng đến khi đủ suất hoặc hết người hoàn thành hợp lệ. Số suất đã công bố giữ nguyên trong suốt vòng. Trước chung kết, cấu hình phải có ít nhất 2 suất. Host theo dõi số người hoàn thành và gia hạn khi cần. Nếu đến hạn mà chỉ có 0 hoặc 1 người hoàn thành hợp lệ ở vòng chưa phải chung kết, chưa chốt kết quả đi tiếp: tạm dừng nhận nước đi và chờ host gia hạn. Sau khi gia hạn, mở lại lượt thi trên các bàn hiện tại với hạn mới; không tính nước đi được gửi trong khoảng tạm dừng. Host có thể kết thúc giải sớm mà không phong quán quân nếu không thể tiếp tục. Chung kết lấy 1 quán quân từ những người hoàn thành hợp lệ; nếu không ai hoàn thành, host chọn thi lại với đề mới hoặc kết thúc không có quán quân.

| Mẫu tham khảo để host điền | Số người bắt đầu và số suất qua từng vòng nếu đủ người hoàn thành |
|---|---|
| 5 vòng | 3.000 → 1.500 → 750 → 375 → 188 → 1 quán quân |
| 7 vòng | 3.000 → 1.500 → 750 → 375 → 188 → 94 → 47 → 1 quán quân |

Trước khi mở phòng, host phải điền và kiểm tra từng con số; vòng chưa phải chung kết không được nhập dưới 2 suất. Ví dụ có thể lấy 10 người sau vòng 6 để chung kết gọn hơn. Khi còn ít người hơn số suất đã nhập, số suất thực tế tối đa bằng N lúc khóa vòng. Giao diện hiển thị rõ số host nhập và số suất thực tế. Không mở vòng chưa phải chung kết nếu danh sách đủ điều kiện dưới 2 người.

### Xác định người thắng

1. Máy chủ công bố thời điểm bắt đầu và hạn cuối. Khoảng thời gian nhận nước đi là từ lúc bắt đầu **đến trước** hạn cuối. So với thời điểm máy chủ tiếp nhận thông điệp đầy đủ, kể cả khi xử lý thông điệp chậm hơn.
2. Máy chủ kiểm tra nước đi cuối bằng cùng bộ luật đã dùng trong cả vòng. Thời gian hoàn thành bằng thời điểm nhận nước đi cuối hợp lệ trừ thời điểm bắt đầu chung và trừ tổng thời gian tạm dừng chờ gia hạn trước nước đi đó. Độ trễ mạng thuộc kết quả đo này.
3. Người hoàn thành được sắp theo thời gian tăng dần. Nếu bằng nhau ở độ chính xác nội bộ, dùng số thứ tự tiếp nhận tăng dần của máy chủ. Giao diện có thể hiển thị 2 chữ số thập phân và giải thích thứ tự khi hai số trông giống nhau.
4. Người đang chơi hiện tiến độ. Hết giờ mà chưa giải xong thì ghi “Chưa hoàn thành”. Không dùng phần trăm tiến độ để cấp suất còn thiếu. 100 suất và 83 người hợp lệ thì lấy 83.
5. Khi chốt, xử lý hết thao tác đã tiếp nhận trước mốc đóng. Lưu danh sách đủ điều kiện, thứ hạng và người đi tiếp trong cùng một giao dịch. Vòng sau đọc đúng danh sách đã chốt.

### Các trạng thái và ngoại lệ

| Trạng thái phòng | Người chơi được làm gì | Host được làm gì |
|---|---|---|
| Nháp | Chưa vào được | Thêm/sắp xếp vòng, chọn đề, kiểm tra và mở phòng |
| Chờ | Vào bằng mã, xem luật, kiểm tra kết nối | Theo dõi số người, bắt đầu giải |
| Đếm ngược | Xem mục tiêu, chờ mở bàn | Theo dõi người tham dự, danh sách đã khóa |
| Đang thi | Gửi nước đi trên bàn của mình, xem đồng hồ và tiến độ | Xem bảng hạng, cộng/giảm giờ, chốt vòng |
| Chờ gia hạn | Xem bàn và kết quả tạm, không gửi nước đi | Đặt hạn mới để mở lại lượt thi hoặc kết thúc giải sớm |
| Kết quả vòng | Xem thời gian, thứ hạng, đi tiếp hoặc bị loại | Xem kết quả, mở vòng kế hoặc xử lý vòng không có người thắng |
| Kết thúc | Xem kết quả chung cuộc | Xem lại từng vòng, tạo giải mới |

- Trước khi giải bắt đầu, người mới chỉ vào được nếu phòng còn suất. Từ lúc host bắt đầu đếm ngược vòng 1, không cấp thêm suất cho người mới, kể cả khi có người đang mất kết nối. Suất đã cấp vẫn được tính vào sức chứa phòng.
- Người đã vào phòng giữ nguyên ID, quyền thi, bàn chơi và thành tích khi mất kết nối, đóng tab hoặc tải lại trang trên cùng trình duyệt và hồ sơ trình duyệt. Khi kết nối lại bằng phiên đã cấp, máy chủ gửi trạng thái hiện tại và bàn chơi riêng để tiếp tục; đồng hồ chung không dừng. Không dùng mã phòng và tên để khôi phục suất trên trình duyệt hoặc thiết bị khác. Nếu xóa dữ liệu phiên của trình duyệt, người chơi không thể tự khôi phục suất sau khi phòng đã khóa. Nếu vòng đã chốt trong lúc vắng mặt, người chơi nhận kết quả đã chốt thay vì tiếp tục gửi nước đi.
- Dùng heartbeat để hiển thị trạng thái kết nối và phục vụ vận hành, không dùng việc mất heartbeat để loại người chơi. Chỉ đưa trang xuống nền chưa đủ để kết luận mất kết nối. Một phiên người chơi chỉ có một kết nối điều khiển bàn tại một thời điểm; kết nối lại không tạo thêm người tham dự hoặc bàn mới.
- Host đăng nhập lại bằng phiên host còn hiệu lực có thể tiếp tục điều hành. Một phiên host điều khiển tại một thời điểm. Nếu host rớt mạng, hạn giờ trên máy chủ vẫn chạy; đến hạn, vòng đủ điều kiện thì tự chốt, còn vòng chưa phải chung kết với dưới 2 người hoàn thành thì chuyển sang chờ gia hạn.
- Lệnh chỉnh thời gian thông thường chỉ hợp lệ nếu máy chủ nhận trước hạn cuối hiện hành và vòng còn mở. Riêng trạng thái chờ gia hạn do chưa đủ 2 người hoàn thành trước chung kết, host được đặt hạn mới trong tương lai để mở lại cùng lượt thi. Giảm đến một hạn trong quá khứ bị từ chối; host có thể dùng “Chốt vòng ngay” khi đã có ít nhất 2 người hoàn thành ở vòng trước chung kết. Kết thúc cả giải khi chưa có chung kết cần xác nhận và ghi “Kết thúc sớm”, không tự phong quán quân.
- Lỗi phía hệ thống làm mất đồng loạt kết nối: đánh dấu gián đoạn, bảo toàn kết quả các vòng đã chốt. Cho host hủy lượt bị lỗi và mở lượt thi lại với đề khác, từ danh sách hợp lệ trước sự cố. Ghi rõ đây là ngoại lệ do ban tổ chức điều hành. Mất kết nối của từng người không tự kích hoạt thi lại.

## 3. Màn hình và trải nghiệm

| Màn hình | Nội dung và hành động bắt buộc |
|---|---|
| Trang vào phòng | Mã, tên, nút tham gia, công tắc sáng/tối. Lỗi riêng cho sai mã, phòng đầy, phòng đã khóa. |
| Phòng chờ | Tên đã nhận, số người, số vòng, quy tắc vào muộn và kết nối lại, trạng thái chờ. Máy đã vào phòng không đăng ký lại khi bấm nút hai lần. |
| Chuẩn bị vòng | “Vòng 2/7 · Water Sort · Vừa”, mục tiêu một câu, hướng dẫn bằng một thao tác mẫu, thời lượng và số suất. Tải sẵn tài nguyên chung. |
| Đang thi | Bàn chơi chiếm diện tích chính. Đồng hồ, mục tiêu, tiến độ cá nhân, khu vực top 10 có thể thu gọn. Có trạng thái đã hoàn thành và đang chờ chốt. |
| Kết quả vòng | Ví dụ “Bạn đứng thứ 82/750 · 01:16,42 · Được vào vòng 4”. Nếu bị loại, hiển thị lý do. Người bị loại còn kết nối có thể theo dõi bảng hạng ở chế độ chỉ xem. |
| Kết quả giải | Quán quân, top chung kết theo số người thực sự hoàn thành, thành tích cá nhân từng vòng đã chơi. |
| Host cấu hình | Tên giải, mã phòng, giới hạn người, số vòng, game, mức Dễ/Vừa/Khó, thời lượng và suất đi tiếp. Xem trước số người còn lại. |
| Host điều hành | Số người đang thi/đã hoàn thành/mất kết nối, đồng hồ, top đầu, tìm người theo tên hoặc ID, bảng phân trang, nút điều hành chỉ bật khi hợp lệ. |
| Host xem lại | Kết quả từng vòng, danh sách đi tiếp, lịch sử đổi giờ/chốt vòng và thông tin vòng thi lại. |

**Trên điện thoại:** hỗ trợ chọn–chọn thay cho kéo ở các game phù hợp. Dùng nút xoay Tangram, điều hướng Sokoban bằng chạm và chọn hướng cho 2048. Tránh để cuộn trang giành thao tác với bàn game. Màu bóng, nước, chấm nối có thêm ký hiệu. Kiểm thử ở chiều rộng 360 px, màn dọc/ngang, kích thước chữ lớn và chế độ tối. Mọi hành động thi đấu cần dùng được bằng chuột trên máy tính.

## 4. Danh mục 12 game và điều kiện nghiệm thu

| Game | Luật, thao tác và điều kiện thắng | Tiến độ trực tiếp | Kiểm thử riêng |
|---|---|---|---|
| Mahjong Solitaire | Chọn hai quân cùng hình. Mỗi quân phải không bị đè và có ít nhất một bên trái/phải thoáng. Dọn hết quân để thắng. | Số cặp đã dọn / tổng | Quân bị đè hoặc kẹt hai bên không chọn được. Màn phát hành có ít nhất một lời giải. |
| Lật thẻ nhớ | Chạm hai lá để lật. Trùng hình thì giữ ngửa, khác thì úp lại sau khoảng nghỉ cố định. Tìm đủ các cặp. | Cặp đã tìm / tổng | Máy chủ giữ bí mật các mặt bài, kiểm tra thứ tự lật và thời gian chờ. Chặn lật lá thứ ba khi đang so cặp. |
| Water Sort | Chọn ống nguồn và đích. Chỉ rót lớp cùng màu trên cùng sang ống trống hoặc cùng màu trên đỉnh, đến khi hết lớp hoặc đầy đích. Thắng khi mỗi màu nằm trong một ống đầy, các ống dư trống. | Số ống đầy đúng một màu / số màu | Bảo toàn thể tích và màu. Không rót vào ống đầy, sai màu hoặc chính nó. |
| Tangram | Kéo, xoay, lật mảnh được phép để phủ hình đích. Dùng lưới bắt dính và góc xoay cố định. | Diện tích phủ hợp lệ / diện tích đích | Dùng đủ 7 mảnh, nằm trong biên, không chồng diện tích. Chấp nhận nhiều cách ghép đúng. |
| Ghép tranh Jigsaw | Kéo mảnh về đúng vị trí trên tranh. Bản đầu dùng hướng cố định và bắt dính khi đủ gần. | Số mảnh đã khớp / tổng | Hai mảnh không chiếm cùng chỗ. Đổi kích thước màn hình vẫn giữ tọa độ logic. |
| Trượt khối mở đường | Kéo khối theo trục cho phép để đưa khối mục tiêu tới cửa. | Lượt trượt và trạng thái thoát | Chặn đi xuyên khối, trượt chéo hoặc thoát ở cửa sai. |
| Sokoban | Chạm ô kề hoặc nút hướng để bước. Chỉ đẩy một thùng khi ô sau còn trống. Đưa đủ thùng lên đích. | Số thùng ở đích / tổng | Không kéo thùng, không đẩy đôi. Có nút chơi lại khi kẹt. |
| Nối chấm cùng màu | Kéo đường ngang/dọc nối từng cặp. Các đường không giao nhau. Trong bản thi phải phủ kín mọi ô. Cho vẽ lại đường. | Cặp đã nối / tổng và ô đã phủ / tổng | Chặn đi chéo, nhảy ô, đi qua đầu màu khác và báo thắng khi còn ô trống. |
| 2048 | Vuốt hoặc nhấn nút hướng. Gộp ô bằng nhau, một ô chỉ gộp một lần mỗi lượt. Đạt ô mục tiêu của vòng, ví dụ 128 hoặc 256. | Ô lớn nhất và mục tiêu | Nước đi không đổi bảng không sinh ô. Cùng trạng thái, hạt giống và nước đi phải cho cùng kết quả. |
| Bắn bóng màu | Ngắm bằng chuột/chạm rồi bắn. Ghép cụm từ 3 bóng cùng màu để xóa, bóng mất liên kết với trần sẽ rơi. Thắng khi dọn sạch bàn. | Số bóng còn lại, số lượt đã bắn | Dùng cùng lưới, quy tắc va chạm, phản xạ, gắn ô và chuỗi màu. Máy chủ mô phỏng từ góc bắn đã chuẩn hóa. |
| Sudoku | Chọn ô và số trên bàn phím ảo. Bảo toàn số đề cho. Thắng khi bảng kín và thỏa hàng, cột, khối. | Ô trống đã điền / số ô trống ban đầu | Điền đủ nhưng sai luật chưa thắng. Kiểm tra đề có lời giải duy nhất trước khi phát hành. |
| Lights Out | Chạm một ô để đảo ô đó cùng các ô kề trên/dưới/trái/phải. Tắt hết đèn để thắng. | Số đèn đang sáng và số lượt | Góc đổi 3 ô, cạnh đổi 4, ô giữa đổi 5 trên bảng từ 3×3. Dùng màn có sẵn hoặc chức năng tạo màn của source game, kiểm tra bàn có thể thắng và ban đầu chưa thắng. |

**Nguồn màn chơi và độ khó.** Mỗi game phải có ba mức Dễ, Vừa, Khó để host chọn theo vòng. Ưu tiên dùng các mức và màn có sẵn trong source game. Nếu source đặt tên mức khác, ánh xạ màn hoặc tham số tạo màn của source vào ba mức chung. Người tổ chức chỉ chọn mức; hệ thống gán màn hợp lệ theo mức, không yêu cầu host tự ra đề hoặc chọn màn. Mỗi màn dùng trong giải lưu mức khó, mã nguồn, phiên bản luật, kích thước, mục tiêu, dữ liệu ban đầu và cấu hình ngẫu nhiên cần thiết để phát đúng cùng một màn cho mọi người. Kiểm tra màn có thể hoàn thành bằng lời giải hoặc cách kiểm định phù hợp với game, giữ dữ liệu bí mật ở phía máy chủ. Kiểm tra giấy phép của mã nguồn và tài nguyên trước khi tích hợp; máy chủ vẫn kiểm tra nước đi và điều kiện thắng theo bảng trên. Chạy thử với người thật để hiệu chỉnh cách xếp mức và thời lượng từng game. Khi cho phép chơi lại cùng vòng, đồng hồ chung vẫn chạy, màn và quy luật sinh ngẫu nhiên vẫn như ban đầu. Ghi chính sách chơi lại vào cấu hình trước giải.

## 5. Kiến trúc triển khai

| Thành phần | Lựa chọn cho bản localhost | Trách nhiệm |
|---|---|---|
| Web | React, TypeScript, Vite | Giao diện tiếng Việt, bàn chơi tương tác, đồng hồ, trang host, chủ đề sáng/tối. |
| Máy chủ | Node.js, TypeScript, HTTP + Socket.IO | Là nguồn quyết định duy nhất cho trạng thái phòng, thứ tự thao tác, giờ, kết quả và quyền đi tiếp. |
| Trạng thái trong RAM | Một tiến trình điều hành phòng | Bàn riêng của từng người, kết nối, thứ tự tiếp nhận, bảng hạng tạm. |
| Lưu bền | SQLite, giao dịch, migration | Cấu hình, người tham dự, mốc giờ, sự kiện quản trị và kết quả đã chốt. |
| Đo tải | Trình giả lập dùng cùng thư viện Socket.IO client | Giữ kết nối và thực hiện nước đi qua đúng giao thức của người chơi thật. |

**Luồng một nước đi:** trình duyệt gửi mã vòng, số thứ tự và thao tác → máy chủ đóng dấu thời điểm nhận → xác thực người chơi và áp luật → trả kết quả riêng → cập nhật bảng hạng nếu có người vừa thắng. Trình duyệt hiển thị hiệu ứng ngay khi phù hợp rồi đối chiếu với câu trả lời. Ví dụ Jigsaw chỉ gửi vị trí thả cuối, không gửi từng điểm ảnh trong lúc kéo.

**Đồng hồ và phát dữ liệu.** Máy chủ dùng đồng hồ đơn điệu cho thời lượng/thứ tự trong tiến trình, mốc giờ thực để hiển thị và lưu lại. Client lấy chênh lệch giờ khi vào phòng, tự vẽ đếm ngược từ hạn cuối. Khi host đổi hạn, tăng phiên bản vòng, thay lịch đóng và phát hạn mới. Bộ hẹn giờ cũ phải kiểm tra phiên bản trước khi đóng. Nếu đến hạn ở vòng trước chung kết mà dưới 2 người hoàn thành, tạm dừng lượt thi, ghi mốc bắt đầu chờ và chặn nước đi; khi host gia hạn, ghi khoảng tạm dừng để trừ khỏi thời gian hoàn thành. Phát top 10, số người hoàn thành khoảng mỗi giây; hạng cá nhân gửi riêng. Không phát danh sách 3.000 người sau mỗi nước đi.

**Cấu trúc mã nguồn đề xuất**

```text
apps/web/                 Giao diện người chơi, host, bộ hiển thị từng game
apps/server/              HTTP, Socket.IO, quyền truy cập, điều phối giải
packages/game-rules/      Luật thuần TypeScript, mỗi game một thư mục
packages/protocol/        Schema và kiểu dữ liệu cho thông điệp hai chiều
content/levels/           Đề có phiên bản, dữ liệu kiểm định chỉ dùng phía server
content/assets/           Hình, âm thanh, thông tin quyền sử dụng
db/migrations/            Schema SQLite và chỉ mục
tests/integration/        Test phòng, vòng, thời gian, giao dịch
tests/e2e/                Luồng thực tế với nhiều phiên trình duyệt
tools/load/               Người chơi giả lập, kịch bản và xuất số đo
```

Mỗi game cung cấp các hàm tạo trạng thái riêng từ đề, lọc dữ liệu được phép gửi ra màn hình, áp nước đi, tính tiến độ và kiểm tra thắng. Bộ luật thuần không đọc đồng hồ hoặc tự sinh ngẫu nhiên ngoài nguồn đã truyền vào. Mỗi lượt thi có ID riêng, kể cả khi tổ chức lại cùng một vòng. Khi bổ sung game mới, đăng ký cả bộ luật máy chủ, thành phần giao diện, ít nhất một màn đã kiểm định và ca kiểm thử thắng/thua.

## 6. Dữ liệu, giao thức và tính nhất quán

| Bảng | Trường chính cần có |
|---|---|
| tournaments | id, room_code, status, capacity, host_session_hash, created_at, locked_at, ended_at |
| participants | id, tournament_id, display_name, session_hash, joined_at, disconnected_at, eligibility |
| rounds | id, tournament_id, ordinal, game_key, difficulty, level_version, duration_ms, qualifying_slots, restart_allowed |
| attempts | id, round_id, attempt_no, status, version, seed, starts_at, ends_at, paused_at, total_paused_ms, closed_at, close_reason |
| attempt_players | attempt_id, participant_id, eligibility_at_start, initial_state_ref. Khóa chính ghép cố định danh sách thi. |
| round_results | attempt_id, participant_id, result_status, elapsed_ms, finish_order, rank, qualified, progress_summary |
| host_events | command_id, tournament_id, attempt_id, actor_id, event_type, before_value, after_value, created_at |

Tạo ràng buộc duy nhất cho kết quả của một người trong một lượt, thứ tự vòng trong giải và mã lệnh host. Đảm bảo chỉ có một giải đang hoạt động bằng ràng buộc phía cơ sở dữ liệu trong thao tác tạo. Kết quả vòng, suất đi tiếp và trạng thái chốt phải cùng thành công hoặc cùng hủy. Giữ thao tác game thường xuyên trong RAM và giữ nguyên qua lần kết nối lại; lưu mốc quan trọng như hoàn thành, chốt vòng và thay đổi giờ. Nếu khởi động lại giữa vòng và không khôi phục được chính xác mọi bàn chơi, đánh dấu lượt gián đoạn theo mục 2.

| Hướng | Thông điệp/API đề xuất | Mục đích |
|---|---|---|
| HTTP | POST /api/host/session, POST /api/tournaments | Xác thực host bằng bí mật cấu hình trên máy chạy, tạo giải và phiên điều hành. |
| HTTP | PUT /api/tournaments/:id/rounds | Lưu cấu hình có kiểm tra phiên bản khi giải còn ở trạng thái nháp; yêu cầu đủ số suất cho mọi vòng trước khi mở phòng. |
| Client → server | room.join {code, name, requestId}, room.resume {code, requestId} | Join kiểm tra sức chứa và trạng thái trong cùng thao tác cấp suất; trả ID công khai và phiên riêng. Resume xác thực phiên đã cấp, không chiếm suất mới và trả trạng thái/bàn chơi hiện tại. |
| Host → server | host.openLobby, host.startRound, host.adjustTime, host.closeRound, host.nextRound, host.retryRound, host.end | Mỗi lệnh có commandId và expectedVersion của phòng. Lệnh điều hành lượt đang có mang attemptId, nextRound mang previousAttemptId. |
| Player → server | game.move {attemptId, inputEpoch, seq, action}, game.restart {attemptId, inputEpoch, seq} | Xác nhận phiên đang thi, lượt/cửa sổ đúng, nước đi đúng thứ tự, hợp luật và còn giờ; chơi lại phải được cấu hình cho phép. |
| Server → cá nhân | game.ack, player.result, player.status | Báo nước đi đã nhận, bản cập nhật bàn, tiến độ, kết quả và lý do loại. |
| Server → phòng | room.snapshot, round.countdown, round.started, round.timeChanged, round.awaitingExtension, leaderboard.update, round.closed, tournament.ended | Dữ liệu hiển thị đã lọc theo vai trò. Snapshot chứa phiên bản để xử lý sự kiện cũ hoặc thiếu. |
| HTTP cho host | GET /api/tournaments/:id/results?round=...&page=... | Tìm kiếm và xem kết quả phân trang sau khi chốt. |

Ví dụ host đặt hạn mới thêm 30 giây so với hạn hiện tại đang hiển thị:

```json
{"event":"host.adjustTime","commandId":"cmd-147","attemptId":"r2-a1","expectedVersion":4,"newEndsAt":1800000090000}
```

Máy chủ kiểm tra quyền và hạn hiện tại, chỉ áp dụng một lần rồi trả hạn cuối mới cùng version 5. Client nhận lại version 4 sẽ bỏ qua. Nước đi gửi trùng cùng seq trả lại kết quả đã ghi, seq thiếu trả lỗi để đồng bộ trước khi tiếp tục. Khi kết nối lại, máy chủ xác thực phiên cũ, trả snapshot riêng cùng seq cuối đã xử lý và không cấp thêm suất; trình duyệt không tự khai ID, bàn chơi hay thành tích. Máy chủ không nhận điểm, tiến độ hoặc thời gian tự khai từ trình duyệt. Phân quyền theo phiên máy chủ, không dựa vào đường dẫn /host. Không gửi khóa host, token, lời giải hoặc mặt thẻ chưa lật trong snapshot công khai. Giới hạn độ dài tên, kích thước thao tác và tần suất gửi hợp lý theo game. Ghi mã lỗi dễ dịch như ROOM_LOCKED, ROOM_FULL, OUT_OF_TIME, DISQUALIFIED, STALE_ROUND.

Tham khảo kỹ thuật: [bảo đảm truyền sự kiện của Socket.IO](https://socket.io/docs/v4/delivery-guarantees/). Ứng dụng tự xử lý xác nhận, lệnh trùng và ảnh chụp trạng thái.

## 7. Pipeline phát triển và bàn giao

| Mốc | Việc thực hiện theo thứ tự | Đầu ra nghiệm thu |
|---|---|---|
| M0 · Luật và màn hình | Chốt luật mặc định, mẫu 5/7 vòng, thiết kế trang người chơi và host ở hai kích thước. | Từ danh sách thời gian mẫu tính đúng người đi tiếp, kể cả hòa, thiếu người và mất kết nối. |
| M1 · Nền dự án | Dựng workspace, web/server, cấu hình môi trường, migration, một lệnh chạy cả hai, kiểm tra kiểu và dữ liệu mẫu. | Máy mới cài được theo README, mở được trang host và người chơi, xem được trạng thái máy chủ. |
| M2 · Một giải chạy xuyên suốt | Làm phòng, xác thực host, timer, kết nối lại cùng phiên, hai màn Lights Out, chốt và công bố kết quả. | Một host và ba người thật chạy được giải hai vòng trên máy tính/điện thoại; tải lại trang không tạo suất mới hoặc xóa bàn chơi. |
| M3 · Đo tải sớm | Viết bot chơi Lights Out có nước đi hợp lệ, chạy 100 → 500 → 1.500 → 3.000 người cùng một phòng. | Có báo cáo cấu hình máy, số liệu và sai lệch nếu có. Sửa nút thắt rồi đo lại. |
| M4 · Giải năm game | Thêm lật thẻ nhớ, Water Sort, Jigsaw và trượt khối. Tích hợp và kiểm tra ba mức Dễ/Vừa/Khó từ màn hoặc tham số tạo màn của source. | Người thật thi 5 vòng, cùng mức và màn, đúng suất từng vòng. |
| M5 · Đủ danh mục | Thêm Mahjong, Tangram, Sokoban, nối chấm, 2048, bắn bóng và Sudoku. Ưu tiên kiểm định hình học/va chạm ở Tangram và bắn bóng. | Cả 12 game chơi bằng chuột và chạm, có ba mức khó, dùng được màn từ source đã tích hợp và có kiểm thử riêng. |
| M6 · Hoàn thiện vận hành | Xử lý sự cố mạng diện rộng, hồi phục host, thử lại vòng gián đoạn, chế độ tối, tìm kiếm kết quả, điều hành trên điện thoại. | Diễn tập lỗi có chủ đích, đối chiếu được từng suất và hành động điều hành. |
| M7 · Nghiệm thu | Chạy giải 5 vòng và 7 vòng, thử 3.000 người với các game có tần suất thao tác cao, đo cả lúc chốt. | Bàn giao mã nguồn, hướng dẫn chạy, màn đã tích hợp, báo cáo đo tải và biên bản diễn tập. |

**Bài kiểm tra đầu tiên cho M2.** Tạo hai vòng Lights Out, host nhập 2 suất đi tiếp cho vòng đầu. Cho ba thiết bị vào phòng. Host bắt đầu, thử vào muộn bằng thiết bị thứ tư, rồi cộng 30 giây. Một người tải lại trang và tiếp tục đúng bàn chơi cũ. Ba người hoàn thành lần lượt. Kiểm tra chỉ hai người đầu được mở bàn vòng hai. Host mở chung kết và công bố quán quân. Đối chiếu kết quả sau khi tải lại trang host.

## 8. Kiểm thử và tiêu chí chấp nhận

### Kiểm thử chức năng

- **Luật từng game:** chạy chuỗi lời giải mẫu từ trạng thái ban đầu, xác minh điều kiện thắng. Thử nước đi ngoài biên, sai lượt và chơi lại. Chạy cùng đầu vào trên nhiều kích cỡ màn hình và kiểm tra kết quả logic giống nhau.
- **Thời gian:** dùng đồng hồ giả lập để kiểm tra nước đi ngay trước hạn, đúng hạn và sau hạn. Thử host cộng giờ ngay trước hạn cũ; hẹn giờ cũ không được đóng vòng. Thử giảm giờ rồi nhận nước đi sau hạn mới. Ở vòng trước chung kết, thử đến hạn với 1 người hoàn thành: chặn nước đi trong lúc chờ, host gia hạn rồi mở lại cùng bàn, trừ đúng khoảng chờ khỏi thời gian hoàn thành; không tự phong quán quân.
- **Đồng thời:** hai yêu cầu giành suất thứ 3.000, host bấm bắt đầu/chốt hai lần, nước cuối gửi lặp, host đóng trong lúc nhiều người vừa thắng. Kết quả và quota phải có thể đối chiếu với thứ tự tiếp nhận.
- **Phân quyền:** người chơi gọi lệnh host, người đã loại gửi nước đi vòng sau, cùng phiên mở tab thứ hai, người vào muộn đổi tên thử lại. Tất cả bị chặn đúng luật và giao diện giải thích lý do.
- **Khôi phục:** tải lại trang host; ngắt mạng rồi kết nối lại cùng phiên khi đang chơi, sau hoàn thành và giữa hai vòng; thử tải lại trang người chơi và mở kết nối điều khiển thứ hai; khởi động lại máy chủ giữa vòng và sau khi chốt. Không cấp thêm suất khi kết nối lại, bàn chơi và kết quả đã chốt không thay đổi.
- **Trình duyệt thật:** thử chuột, cảm ứng, xoay thiết bị, tab nền, màn nhỏ và sáng/tối. Kiểm tra host đọc và chỉnh giờ được khi bảng hạng đang cập nhật.

### Bài đo 3.000 người trong cùng một phòng

1. Ghi CPU, RAM, hệ điều hành, phiên bản Node, phiên bản mã nguồn, tốc độ mạng và cấu hình máy tạo tải. Nếu có thể, đặt bộ tạo tải ở máy khác trong LAN.
2. Chạy theo nấc 100, 500, 1.500 và 3.000 kết nối. Thử thêm kết nối thứ 3.001 để kiểm tra phòng đầy. Với mỗi nấc, ghi cả giai đoạn chờ, đếm ngược, chơi và chốt.
3. Cho mỗi bot thực hiện chuỗi thao tác có thể kiểm chứng, cách nhau khoảng 1–3 giây, có nhóm thao tác dồn. Giả định trung bình 1 thao tác mỗi 2 giây tương đương 1.500 thao tác/giây ở đầu giải. Điều chỉnh theo số đo người thật từng game.
4. Tạo đợt hoàn thành dồn vào giây cuối, chỉnh hạn giữa vòng, cho một nhóm rớt mạng. So sánh kết quả với danh sách tham chiếu tính từ dấu thời gian và thứ tự tiếp nhận của máy chủ.
5. Chạy đủ giải 5 và 7 vòng. Ngoài số người đang thi, giữ cả người bị loại còn xem bảng hạng để kiểm tra lưu lượng phát cho cả phòng.
6. Ghi độ trễ xác nhận nước đi ở p50/p95/p99, độ trễ phát hạn mới, độ trễ bảng hạng, CPU, RAM, độ trễ vòng lặp Node, dung lượng dữ liệu mỗi giây, lỗi và số kết nối rơi. Theo dõi xu hướng RAM khi chơi nhiều giải liên tiếp.

| Tiêu chí | Mốc nghiệm thu ban đầu |
|---|---|
| Chính xác | 0 kết quả trùng, 0 suất cấp sai, 0 nước đi hết giờ được tính, 0 người mới vào muộn được thi; người cũ kết nối lại không mất quyền thi chỉ vì mất mạng. |
| Sức chứa | Đủ 3.000 phiên người chơi trong một phòng cộng phiên host, hoàn thành toàn kịch bản đã công bố. |
| Phản hồi | Mục tiêu trong LAN: p95 xác nhận nước đi ≤ 250 ms; p95 phát thay đổi hạn giờ ≤ 1 giây. |
| Bảng hạng | p95 độ trễ hiển thị cập nhật ≤ 2 giây. Kết quả sau chốt khớp dữ liệu đã lưu. |
| Phạm vi kết luận | Ghi số người thực sự thao tác, máy và mạng đã thử. Phân biệt kết quả bot với kết quả thử trên trình duyệt điện thoại thật. |

Mẫu báo cáo gồm ngày, phiên bản, cấu hình máy, game/màn, số kết nối, số thao tác/giây, độ trễ, RAM đỉnh, sai kết quả và kết luận đạt/chưa đạt. Khi chưa chạy, ghi “Chưa đo”.

## 9. Chạy localhost và tổ chức một buổi thi thử

Khi triển khai, ghi rõ phiên bản Node được hỗ trợ trong repository, chốt dependency bằng lockfile và cung cấp các lệnh dưới đây ở thư mục gốc. Tách dữ liệu demo khỏi dữ liệu giải đang tổ chức.

```powershell
npm ci
Copy-Item .env.example .env
npm run db:migrate
npm run seed:demo
npm run dev
```

- Cấu hình đề xuất: web cổng 5173, máy chủ cổng 3001, đường dẫn SQLite dưới data/, dung lượng phòng 3.000 và bí mật cho host đặt trong biến môi trường phía server. Không đưa bí mật vào cấu hình công khai gửi xuống trình duyệt.
- Trên máy chủ thử nghiệm, mở http://localhost:5173/host để tạo giải và http://localhost:5173/ để vào phòng. Cho Vite chuyển tiếp /api và /socket.io tới server, gồm nâng cấp kết nối WebSocket.
- Để thử điện thoại, cho web lắng nghe trên địa chỉ LAN, kết nối cùng Wi-Fi, mở http://IP-CUA-MAY-CHAY:5173/ và chỉ cho phép cổng cần thiết trên mạng riêng. Frontend dùng cùng origin thay vì ghi cứng localhost vào URL kết nối. Trên điện thoại, localhost là chính điện thoại.
- Các lệnh nghiệm thu cần có: `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`, `npm run load -- --users 3000 --scenario tournament`. Chạy bài tải trong phòng thử riêng trước buổi diễn tập.
- **Trước giải:** kiểm tra màn đã tích hợp và tài nguyên, dung lượng đĩa, kết nối điện thoại thật, cách kết nối lại, thời lượng và số suất host đã điền cho từng vòng. Host lưu thông tin phiên điều hành và thử một vòng ngắn trên phòng demo.
- **Trong giải:** công bố mã, kiểm tra số người, nhắc luật, bắt đầu. Theo dõi số đã hoàn thành và hạn cuối. Khi chốt, xem số người hợp lệ, số đi tiếp và lý do bất thường trước khi mở vòng kế.
- **Sau giải:** đối chiếu top chung kết, kiểm tra kết quả đã lưu, sao lưu SQLite bằng cơ chế backup nhất quán rồi đóng phòng. Chỉ đặt lại dữ liệu demo qua thao tác riêng có xác nhận.
- **Phạm vi localhost:** thử tải dịch vụ bằng bot và thử nghiệm trải nghiệm trên thiết bị thật là hai bước độc lập. Tổ chức cho 3.000 thiết bị thật cùng một địa điểm còn cần thử hạ tầng Wi-Fi của địa điểm. Triển khai Internet và chọn nhà cung cấp lưu trữ là giai đoạn sau.

## 10. Checklist bàn giao cuối

- [ ] Có thể dựng dự án từ mã nguồn sạch, tạo dữ liệu mẫu và chạy trên localhost theo README.
- [ ] Có đủ 12 game hoạt động với ba mức Dễ/Vừa/Khó, màn từ source đã tích hợp được kiểm tra khả năng hoàn thành, tài nguyên có quyền sử dụng và mục tiêu tiếng Việt cho mỗi vòng.
- [ ] Host tạo giải, chọn thứ tự/đề/hạn/quota, xem trước, mở phòng, chỉnh giờ trực tiếp, chốt, sang vòng và kết thúc được.
- [ ] Người chơi trên điện thoại và máy tính vào bằng mã + tên, nhận cùng đề, thấy thời gian, tiến độ, hạng và kết quả của mình.
- [ ] Bảng hạng và danh sách đi tiếp khớp bộ luật kể cả khi hòa, thiếu người, mất mạng, hết giờ hoặc thi lại.
- [ ] Có giao diện sáng/tối, thông báo dễ hiểu và thao tác hoàn chỉnh bằng chuột hoặc cảm ứng.
- [ ] Hoàn tất bài thử tải 3.000 người cùng phòng và lưu số liệu thực đo kèm cấu hình, giới hạn còn lại.
- [ ] Diễn tập xong một giải 5 vòng và một giải 7 vòng, có kết quả lưu bền và hướng dẫn xử lý sự cố cho host.

**Thứ tự ưu tiên khi bắt tay vào code:** hoàn thành M2 và chạy được giải hai vòng bằng thiết bị thật, đo tải ở M3, sau đó mở rộng danh mục. Dùng checklist bàn giao để quyết định khi nào bản localhost đủ điều kiện tổ chức thi thử.
