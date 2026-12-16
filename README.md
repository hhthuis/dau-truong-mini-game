# GAME – Đấu Trường Mini Game

## Tóm tắt project

GAME là web tổ chức giải đấu mini game nhiều người chơi. Host tạo phòng, cấu hình các vòng thi; người chơi tham gia bằng mã phòng và thi đấu theo thời gian thực. Server quản lý bàn chơi, tiến độ và kết quả.

Các game hiện có:

- **Lật thẻ nhớ:** tìm các cặp thẻ giống nhau.
- **Water Sort:** rót và phân loại màu vào các chai.
- **Jigsaw:** ghép tranh thành ảnh hoàn chỉnh.
- **Trượt khối (Rush Hour):** di chuyển xe để mở đường cho xe mục tiêu.
- **Mahjong Solitaire:** ghép các quân giống nhau đang có thể chọn.
- **Tangram:** xoay và đặt các mảnh để tạo thành hình.
- **Flow Connect:** nối các cặp điểm cùng màu.
- **Schulte:** tìm số theo thứ tự trên lưới.
- **UnSpool:** dọn các mũi tên khỏi bàn.
- **Flappy Bird:** điều khiển chim vượt chướng ngại vật và đạt điểm mục tiêu.
- **Mental Math:** trả lời câu hỏi tính nhẩm theo chế độ và độ khó host chọn.
- **24 Game:** kết hợp các số và phép tính để tạo kết quả 24.
- **Sumo Bumpers:** cùng đấu trên một sân, đạt 3 điểm được an toàn; tiếp tục đến khi đủ số suất host chọn, không có bot.

## Cách sử dụng

### 1. Cài đặt và chạy

Cần cài **Git** và **Node.js 24 LTS**. Từ terminal, chạy:

```bash
git clone <URL_REPOSITORY>
cd GAME
npm ci
```

Thay `<URL_REPOSITORY>` bằng địa chỉ GitHub của repository và `GAME` bằng tên thư mục được clone nếu khác.

Tạo file cấu hình môi trường:

```powershell
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Sao chép chuỗi vừa tạo vào giá trị `GAME_HOST_SECRET` trong `.env`. Giữ bí mật file `.env`, không commit file này lên GitHub.

Khởi tạo SQLite và chạy ứng dụng:

```bash
npm run db:migrate
npm run dev
```

Mở web tại `http://localhost:5173`. Trang dành cho host ở `http://localhost:5173/host`.

### 2. Host tạo giải và mở phòng

1. Mở `http://localhost:5173/host` và đăng nhập bằng `GAME_HOST_SECRET` đã đặt trong `.env`.
2. Tạo bản nháp giải, nhập tên giải và sức chứa phòng; chọn số vòng thi cần tổ chức.
3. Với từng vòng, chọn game, độ khó, thời lượng và số người được đi tiếp. Một số game có cấu hình riêng, ví dụ chế độ của Mental Math, kích thước lưới Schulte hoặc điểm mục tiêu Flappy Bird.
4. Kiểm tra cấu hình rồi nhấn **Mở phòng & Khóa cấu hình**. Sau khi xác nhận, mã phòng được tạo để chia sẻ cho người chơi.
5. Người chơi mở `http://localhost:5173`, nhập mã phòng và tên để tham gia. Khi đã sẵn sàng, host nhấn **Bắt đầu Vòng 1 & Khóa đăng ký** trên màn hình quản trò.
6. Host điều khiển các vòng tiếp theo và chốt kết quả từ màn hình quản trò.

Sau khi mở phòng, cấu hình các vòng được khóa để mọi người cùng thi theo một giải đã công bố.

Với **Sumo Bumpers**, tối đa 30 người đủ điều kiện cùng một sân. Người đạt 3 điểm được ghi nhận đi tiếp và xem các lượt còn lại. Khi đủ suất, game dừng để host chốt vòng. Nếu hết giờ trước khi đủ suất, host gia hạn để tiếp tục với điểm đã có.
