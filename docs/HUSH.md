# Hush: The Voice Thief

## Cách chơi
| Phím | Việc |
| --- | --- |
| WASD hoặc mũi tên | Đi |
| J, K, L | Đánh, đỡ, lăn né |
| I, O, P, U | Ba skill và Ultimate của hệ đã chọn |
| E | Mở, nói chuyện, nghỉ ở lửa trại |
| R | Uống bình máu |
| B, T, M, Q | Túi đồ, skill, bản đồ và đi nhanh, side quest |
| V, Esc | Tiếng Việt, tạm dừng |

Cảnh báo **vàng** thì đỡ được, **đỏ** thì phải né. Fire thắng Wind, Wind thắng Earth, Earth thắng Water, Water thắng Fire.

## Ba chapter
1. **The Silent Village**: cứu ba người, tìm skill O, xuống Bell Crypt, đấu The Bell Keeper.
2. **The Whisper Woods**: đọc ba phiến đá ký ức, vào Lost Temple, đấu Kai đeo mặt nạ.
3. **The Fortress in the Sky**: Echo lộ mặt và lấy mất Ultimate, Kai cùng chiến đấu, lấy lại Ultimate, đấu Hush, chọn một trong hai kết cục bằng First Conditional.

Ba hang phụ (Old Mine, Moth Cave, Eagle's Nest) không bắt buộc, có quái lớn và rương.

## Mười side quest
Người có việc cần nhờ có dấu ! vàng trên đầu, dấu xanh là quay lại nhận quà. Mỗi quest trả thưởng một lần.

| Người giao | Việc |
| --- | --- |
| Mia (sau khi được cứu) | Đọc gợi ý để tìm đúng một trong ba cái hộp ở Old Farm |
| Grandpa Ben (sau khi được cứu) | Hạ Rock Golem trong Old Mine |
| Lily (sau khi được cứu) | Tìm 3 mảnh bài hát |
| Farmer Tom, Old Farm | Hạ 8 Mute Bat |
| Ranger Ivy, Lake Camp | Hạ 8 Root Crawler |
| Noah, Lake Camp | Đọc gợi ý để tìm cần câu |
| Sam, Lake Camp | Hạ Moth Queen trong Moth Cave |
| Captain Rosa, Old Watchtower | Hạ 8 Cloud Knight |
| Max, Old Watchtower | Tìm 4 bánh răng |
| Nina, Old Watchtower | Nhớ một lời nhắn và nói lại cho Mia |

Bảy quest hỏi thêm một câu tiếng Anh lúc trả. Ba quest đọc hiểu (Mia, Noah, Nina) thì không. Túi đầy thì người giao nhắc em dọn túi trước, phần thưởng không mất.

## Mở khóa boss ở Boss Arena
| Boss | Mốc trong The Voice Thief |
| --- | --- |
| Volt | Chapter 1: trả lại tiếng nói cho 3 người |
| Grumble | Chapter 1: thắng The Bell Keeper |
| Vesper | Chapter 2: đọc 3 tảng đá ký ức |
| Nix | Chapter 2: phá mặt nạ của Kai |
| Bramble | Chapter 3: thắp sáng 2 pha lê ở Storm Cliffs |
| Rivet | Chapter 3: thắng Hush |

## Sửa nội dung không cần code
| Muốn sửa | File trong `content/hush/` |
| --- | --- |
| Lời thoại, mục tiêu, hai kết cục | `story.json` (`say` tiếng Anh, `vi` tiếng Việt, `{hero}` là tên người chơi) |
| Skill của bốn hệ | `elements.json` |
| Máu, đòn, XP của quái và boss | `foes.json` |
| Tên đồ, chỉ số, tỷ lệ rớt | `items.json` |
| Bản đồ, vị trí quái và rương | `world.json` |
| Side quest: lời thoại, mục tiêu, phần thưởng | `quests.json` |
| Mốc mở khóa boss của Boss Arena | `content/bosses.json`, mục `unlock` |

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
