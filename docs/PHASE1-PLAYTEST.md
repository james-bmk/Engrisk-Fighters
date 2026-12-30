# Phase 1: hướng dẫn kiểm thử

## Cách mở
1. Tải file `engrisk-fighters-playtest` (từ Claude hoặc từ tab Checks của Pull Request), giải nén nếu cần.
2. Mở `index.html` bằng Chrome hoặc Edge trên máy tính. Không cần cài đặt hay mạng.

Tự build: `npm ci && npm run build`, file nằm ở `dist/index.html`. Chạy khi phát triển: `npm run dev`. Test: `npm test`, `npm run e2e`.

Tùy chọn trên địa chỉ: `?mode=quick` (trận ngắn), `?questions=1` (số câu hỏi tối đa mỗi trận).

## Checklist thủ công
- [ ] Play, đánh hết một trận, thấy màn kết quả, Play Again thấy HP và meter đầy lại như mới.
- [ ] A/D di chuyển, J đánh, giữ K đỡ, L né; thử cả khi đang bật Unikey.
- [ ] Đầy meter thì thấy "Press U"; bấm U thấy câu hỏi, trận đứng yên, HP không giảm.
- [ ] Trả lời đúng (100%), dùng H rồi đúng (80%), sai hai lần (50%, có giải thích).
- [ ] Câu thứ hai là ngữ pháp.
- [ ] Tắt Learning Challenges ở menu: U đánh ngay, không hỏi.
- [ ] Esc pause; chuyển sang tab khác rồi quay lại thấy đang pause.
- [ ] Thử Easy, Normal, Hard.

## Câu hỏi lấy phản hồi từ học sinh
Hỏi như bạn chơi cùng, không phải kiểm tra. Để em chơi trước, đừng hướng dẫn quá nhiều.
1. Đánh có "đã tay" không? Chỗ nào thấy chậm, đơ hoặc khó chịu?
2. Em muốn thêm đòn gì?
3. Lúc câu hỏi hiện ra em thấy thế nào: thích, bình thường hay phiền?
4. Câu hỏi nhiều quá, ít quá hay vừa?
5. Trả lời sai em cảm thấy gì?
6. Easy có dễ quá không? Trận dài hay ngắn?
7. Em có muốn chơi thêm trận nữa không? (Quan sát xem em có tự bấm Play Again.)
