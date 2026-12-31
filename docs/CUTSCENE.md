# Cutscene mở đầu: The Voice Thief

Bản nháp theo cốt truyện "Hush". Cốt truyện chưa được James duyệt chính thức, nên lời thoại nằm riêng để dễ sửa.

## Xem
- Main Menu, nút **Watch the opening**, hoặc mở thẳng bằng `?cutscene=opening` ở cuối link.
- E, Enter, Space hoặc bấm chuột: đi tiếp. V: bật tiếng Việt. Esc: bỏ qua.
- Tự chạy khi bắt đầu cuộc phiêu lưu mới (nút **HUSH: THE VOICE THIEF**), rồi vào màn chọn hệ. Nút **Watch the opening** để xem lại.

## Sửa lời thoại
Mở `content/cutscenes/opening.json`. Không cần sửa code.

| Trường | Ý nghĩa |
| --- | --- |
| `say`, `vi` | Câu tiếng Anh và bản dịch |
| `who` | `narrator`, `kai`, `hush`, `voice` |
| `wait`, `after` | Số giây xem hình trước câu đầu và sau câu cuối |
| `auto` | Câu tự đi tiếp sau số giây này. Không có thì chờ người chơi bấm |
| `shout` | Chữ to |

Có thể xóa hoặc đổi thứ tự cảnh. `scene` phải là một tên có trong `src/game/cutscene/shots.ts`.

## Quyết định thiết kế
- Câu thoại luôn chờ người chơi bấm, không giới hạn thời gian đọc. Riêng "Look out!" tự chạy.
- Nhân vật chính trùm mũ, không lộ mặt và không có tên, vì học sinh sẽ chọn 1 trong 4 hệ và tự đặt tên.
- Dấu hình chuông trên mặt nạ của Hush cũng nằm trên tháp chuông của làng: gợi trước việc Hush từng là người bảo vệ làng.
- "Follow my voice" đến ngay sau "Don't trust the voice!": gợi trước cú lật Echo.
- Máy bật chế độ giảm chuyển động thì cutscene không rung và không chớp sáng.

## File
`src/core/cutscene/cutscene.ts` (nhịp thời gian), `src/game/cutscene/` (hình), `src/ui/cutscene.ts` (chữ, phím, nút), `src/ui/cutsceneAudio.ts` (âm thanh).
