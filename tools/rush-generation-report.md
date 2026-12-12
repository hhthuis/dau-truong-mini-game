# Rush Hour: 100 bàn ngẫu nhiên có tường

Nguồn gốc: biến đổi 40 bàn trong `vendor/rush/cmd/forty/main.go` bằng nước đi hợp lệ, thêm 1–2 ô tường trống, rồi giải lại để phân mức. Đây là bộ sinh TypeScript cho GAME, không phải lệnh Go `cmd/generate` của repo.

- easy: 30/30 bàn, 120 lần thử
- medium: 30/30 bàn, 140 lần thử
- hard: 40/40 bàn, 560 lần thử
- Tổng: 100 bàn khác nhau; mỗi bàn có ít nhất một tường và lời giải ngắn nhất đã được kiểm tra.
- Thời gian sinh và phân loại: 4502 ms trên máy này.
