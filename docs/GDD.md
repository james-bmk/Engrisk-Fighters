# Engrisk Fighters: Game Design Document

Cập nhật 2026-12-30, gồm các điều chỉnh đã được duyệt. Triết lý: **game first, education integrated**.

## 1. Product vision
Game đối kháng 2D pixel art cho một học sinh lớp 8. Em muốn chơi lại, và càng nhớ tiếng Anh thì chiêu càng mạnh. Tay điều khiển vẫn quyết định phần lớn thắng thua.

## 2. Core gameplay loop (bản MVP)
Chọn nhân vật → đánh một round → đầy Ultimate meter thì tự bấm U → câu hỏi (trận pause) → Ultimate → giữa round có "Power Up" (Skip được) → kết quả → Play Again hoặc Dojo.

## 3. Battle modes
| Mode | Ý nghĩa | Trạng thái |
| --- | --- | --- |
| Standard | Trận thường | Phase 1 |
| Quick | Trận ngắn, ít câu hỏi | Có cấu hình, chỉ mở bằng `?mode=quick` |
| Free | Không giới hạn thời gian trận, không bắt buộc câu hỏi | Sau |
| Dojo | Ôn lại câu đã sai | Sau |

Số câu hỏi mỗi trận (`questionBudget`), HP, sudden death và time limit nằm trong `content/match-rules.json`, không hardcode.

## 4. Chống trận kéo dài vô hạn
Chỉ tính thời gian đánh (không tính lúc trả lời, countdown, pause). Sau `suddenDeathSeconds` sát thương đòn thường nhân đôi và block mất tác dụng. Đến `timeLimitSeconds` thì ai nhiều HP hơn thắng, bằng nhau thì hòa.

## 5. Combat mechanics
| Hành động | Phím | Quy tắc |
| --- | --- | --- |
| Move | A, D (hoặc mũi tên) | Góc nhìn ngang, một màn hình, chưa có nhảy |
| Attack | J | Startup, active, recovery; mỗi đòn trừ máu tối đa một lần |
| Block | K (giữ) | Giảm 80% sát thương, không di chuyển |
| Dodge | L | Lướt, bất tử 0,2 giây, cooldown 0,8 giây |
| Ultimate | U | Cần đầy meter; luôn trúng |
| Pause | Esc | Tự pause khi cửa sổ mất focus |

Combo và Special thuộc Phase 2. Thông số ở `content/combat.json`.

## 6. Characters
Blaze (lửa, người chơi) và Volt (điện, AI). Phase 1 dùng chung bộ đòn và chỉ số. Khác biệt về tốc độ, combo, special làm ở Phase 2. Nhân vật nào cũng học đủ từ vựng và ngữ pháp.

## 7. AI
Easy, Normal, Hard trong `content/ai.json`: độ trễ phản ứng, độ hung hăng, tỉ lệ đỡ và né. Adaptive (sau) chỉ dựa trên khả năng **chiến đấu**, không dựa trên tiếng Anh.

## 8. Learning mechanics
- Câu hỏi chỉ xuất hiện khi người chơi tự bấm Ultimate (và giữa round từ Phase 2+).
- Trận đấu đóng băng hoàn toàn, không giới hạn thời gian trả lời. Đóng câu hỏi xong có countdown, hai bên về vị trí an toàn.
- Đúng ngay: 100%. Dùng hint hoặc đúng lần hai: 80%. Sai hai lần: 50% và hiện giải thích.
- Hết ngân sách câu hỏi hoặc tắt Learning Challenge: Ultimate 80%, không hỏi.
- Phản hồi luôn tích cực. Không bao giờ trừ XP đã tích lũy.
- Phase 1: Multiple Choice, 20 từ, First Conditional; xen kẽ vocabulary và grammar, không lặp trước khi hết bộ.

## 9. Adaptive learning (Phase 5)
Leitner 5 hộp (1, 3, 7, 14, 30 ngày). Đúng khi đến hạn thì lên một hộp; đúng khi chưa đến hạn thì giữ; sai thì lùi 2 hộp và đến hạn ngày mai. Mastered: đúng ở ít nhất 3 ngày khác nhau, có ít nhất 1 lần dạng gõ hoặc sắp xếp, và 1 lần cách lần trước từ 7 ngày. Tối đa 5 kiến thức mới mỗi ngày.

## 10. Progression (Phase 5)
Fighter Level (từ XP) tách biệt English Mastery. Một kiến thức chỉ cho XP một lần mỗi ngày; XP từ trận có trần theo ngày. Không streak, leaderboard, phần thưởng ngẫu nhiên.

## 11. UX flow
Menu (Play lớn nhất) → Arena (Challenge Overlay ở trên) → Results. Giao diện tiếng Anh đơn giản, giải thích tiếng Việt; chữ giao diện nằm ở `src/ui/strings.ts`.

## 12. MVP scope và future
MVP: 2 nhân vật, PvAI, combo, Ultimate, 1 background, 100 từ, 5 chủ điểm ngữ pháp, 4 dạng câu hỏi, XP/Level, adaptive, database, Teacher Lite. Ngoài MVP: Boss, nhiều đấu trường, multiplayer, trang bị, biến hình, Skill Tree, Listening, Speaking, mobile đầy đủ.
