# Hush: The Voice Thief

## Cách chơi
| Phím | Việc |
| --- | --- |
| WASD hoặc mũi tên | Đi |
| J, K, L | Đánh, đỡ, lăn né |
| I, O, P, U | Ba skill và Ultimate của hệ đã chọn |
| E | Mở, nói chuyện, nghỉ ở lửa trại |
| R | Uống bình máu |
| B, T, M | Túi đồ, skill, bản đồ và đi nhanh |
| V, Esc | Tiếng Việt, tạm dừng |

Cảnh báo **vàng** thì đỡ được, **đỏ** thì phải né. Fire thắng Wind, Wind thắng Earth, Earth thắng Water, Water thắng Fire.

## Ba chapter
1. **The Silent Village**: cứu ba người, tìm skill O, xuống Bell Crypt, đấu The Bell Keeper.
2. **The Whisper Woods**: đọc ba phiến đá ký ức, vào Lost Temple, đấu Kai đeo mặt nạ.
3. **The Fortress in the Sky**: Echo lộ mặt và lấy mất Ultimate, Kai cùng chiến đấu, lấy lại Ultimate, đấu Hush, chọn một trong hai kết cục bằng First Conditional.

Ba hang phụ (Old Mine, Moth Cave, Eagle's Nest) không bắt buộc, có quái lớn và rương.

## Sửa nội dung không cần code
| Muốn sửa | File trong `content/hush/` |
| --- | --- |
| Lời thoại, mục tiêu, hai kết cục | `story.json` (`say` tiếng Anh, `vi` tiếng Việt, `{hero}` là tên người chơi) |
| Skill của bốn hệ | `elements.json` |
| Máu, đòn, XP của quái và boss | `foes.json` |
| Tên đồ, chỉ số, tỷ lệ rớt | `items.json` |
| Bản đồ, vị trí quái và rương | `world.json` |

Trong `ending`, câu đầu tiên của `options` là câu đúng; game tự xáo thứ tự khi hiện.

## Số liệu đã chọn
- Mức Easy: quái đánh 60%. Normal 100%. Hard 140%. Đổi trong màn tạm dừng.
- Các con số này chỉ được chỉnh bằng người chơi giả lập, chưa có học sinh nào thử.

## Câu trả lời game chưa chấm được
Khi em viết một câu lạ, game không tính là sai nhưng cũng không mở rương, cửa hay cứu người. Em trả lời thêm một câu chọn đáp án cùng chủ điểm, có sẵn gợi ý. Với Ultimate, câu lạ cho 50% sức mạnh, bằng với trả lời sai hết lượt (James quyết định 2026-12-31). Boss Arena vẫn cho 80%.

## Danh sách chơi thử
1. Bấm ô **The Voice Thief** ở Main Menu. Xem mở đầu, chọn hệ, gõ tên.
2. Đi theo mũi tên vàng tới lửa trại, bấm E.
3. Đánh 4 con quái. Có skill đầu tiên, bấm I.
4. Mở một cái rương, cố ý trả lời sai. Em có hiểu lời giải thích không? Có bị mất gì không?
5. Mặc một món đồ trong túi (B).
6. Cứu ba người, xuống hầm, đấu The Bell Keeper. Đếm số lần thua.
7. Dùng Ultimate, thử để hết 30 giây một lần.
8. Đóng trình duyệt, mở lại, bấm **Continue**.

Hỏi học sinh: Đoạn nào chán? Đoạn nào khó hiểu? Có muốn biết Echo là ai không?
