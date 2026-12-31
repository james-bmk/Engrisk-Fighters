# Engrisk Fighters: Game Design Document

Cập nhật 2026-12-30 cho **product pivot**: Educational Adventure RPG. Phần A là định hướng hiện tại. Phần B giữ thiết kế Battle Arena (Phase 1); chỗ nào hai phần khác nhau thì theo phần A.

# A. Định hướng mới

## A1. Mục tiêu
Sau khi chơi, học sinh lớp 8 hiểu, nhớ, tự viết được câu và dùng được trong ngữ cảnh mới, không chỉ có thêm XP. Game không phải quiz trá hình.

## A2. Tự đánh giá trước khi làm
| Câu hỏi | Trả lời |
| --- | --- |
| Có tăng giá trị giáo dục không? | Có, nhờ tự viết câu, phản hồi theo đúng lỗi và phân biệt mức trợ giúp. Skill Tree và pixel art chỉ tạo động lực. |
| Adventure ít effort nhất? | Top-down, một màn hình, đồ họa vẽ bằng code. Hợp với việc đi tìm theo chỉ dẫn hơn side-scrolling. |
| Tái sử dụng gì? | Combat Engine, AI, Multiple Choice của Arena, âm thanh, Phaser, bộ test, ContentRepository. |
| Nguy cơ quiz trá hình? | Có, cao nhất ở Dojo. Giảm bằng cách: câu viết ra làm thay đổi thế giới, đọc hiểu quyết định đi đâu, không hỏi khi đang di chuyển hay đánh. |
| Thu hẹp gì? | Một nhiệm vụ, 4 chủ điểm nhỏ, không sửa combat, chưa có lịch ôn đầy đủ, chưa có AI grading. |

## A3. Ba chế độ
| Chế độ | Vai trò | Phase 2A |
| --- | --- | --- |
| The Voice Thief | Phiêu lưu, dùng tiếng Anh để mở rương, cứu người và dùng Ultimate | Ba chapter, xem A11 và [HUSH.md](HUSH.md). Từ 0.7.0 thay cho Adventure cũ |
| Dojo | Chọn chủ điểm, học và luyện, không cần đánh nhau | Skill Tree, 10 chủ điểm, 4 dạng bài |
| Boss Arena | Vận dụng qua chiến đấu | Ba boss, xem A9; cứ hai câu thì một câu lấy từ chủ điểm đã học ở Dojo |

## A4. Nhiệm vụ "The Lantern Gate" (đã gỡ ở 0.7.0, giữ lại để tham khảo)
1. Mia hỏi kế hoạch. Học *be going to*, tự viết kế hoạch; câu đó hiện trên màn hình suốt nhiệm vụ.
2. Bảng thông báo viết bằng câu bị động. Học Passive, rồi đọc để biết đồ ở đâu.
3. Tìm viên pha lê và chìa khóa. Không có mũi tên chỉ đường; tìm sai chỗ thì được giải thích, không bị phạt.
4. Robot chỉ hiểu câu bị động. Viết đúng thì đèn lồng sáng, cổng mở.
5. Mây đen kéo tới: dùng *be going to* cho dự đoán (ngữ cảnh mới), rồi trời mưa thật.
6. Lễ hội bắt đầu: Lantern Badge, Fighter XP và danh sách câu em đã viết.

### Nhiệm vụ "The Golden Drum" (đã gỡ ở 0.7.0)
Trống vàng biến mất sau lễ hội. Em dùng Past Simple để kể điều đã thấy, sửa bộ nhớ của robot, đọc bản báo cáo để lần theo con mèo, hỏi mèo vì sao lấy trống, rồi báo lại cho Mia.

### Daily Warm-up
Lần đầu mở game trong ngày (khi đã học từ hôm trước), Mia mời em ôn: một câu nói to từ trí nhớ, rồi tối đa 5 bài. Có nút Later, không ép. Bài đến hạn luôn được chọn trước bài mới, yếu nhất trước; trộn chủ điểm chỉ trong từng nhóm đó. Lịch: 1, 3, 7, 14, 30 ngày; cần trợ giúp thì lùi hai bậc và quay lại ngày mai. Không có streak hay hình phạt khi bỏ một ngày. Thưởng 10 Fighter XP.

## A5. English Mastery tách khỏi Fighter Level
Learn → Recognize → Build → Use → Remember. Mỗi bước giữa cần **2 bài khác nhau tự làm đúng ngay lần đầu, không gợi ý**. Remember: đã đạt bước Use, và tự gõ đúng lại một bài sau ít nhất 3 ngày không gặp nó. Đúng sau gợi ý, đúng sau khi sửa và đã xem đáp án đều được ghi riêng, không tính là thành thạo. Mức hiện tại dựa trên kết quả mới nhất của từng bài: lỗi gần đây (trong 5 bài mới nhất của bước đó) làm mức tạm giảm, làm lại đúng thì mức trở lại. Với danh sách từ vựng, mỗi bước cần 80% số từ (16/20) và Remember cần nhớ lại một nửa số từ. Trả lời sai không làm mất XP. Fighter XP chỉ đến từ nhiệm vụ và trận đấu.

## A6. Skill Tree
8 nhánh. Chủ điểm chưa có bài hiện Coming Soon. Thứ tự chỉ là gợi ý, không khóa. Giáo viên mở chủ điểm bằng cách thêm một file nội dung.

## A7. Hint và feedback
Hint 1 nhắc chủ điểm, 2 cấu trúc, 3 thành phần thiếu, lần bấm thứ 4 hiện đáp án. Bài sai nói rõ sai gì. Câu tự viết chỉ bị chấm Incorrect khi thấy đúng lỗi đó, hoặc thiếu từ hay cấu trúc mà đề yêu cầu. Câu không chắc chắn hiện *Needs review*, kèm câu tham khảo và được giữ lại cho giáo viên.

### Cách viết lời giải thích (theo góp ý 2026-12-30)
Viết cho học sinh lớp 8 yếu ngữ pháp: câu ngắn, mỗi thẻ một ý, bắt đầu từ cách nói tiếng Việt ("định", "sắp", "được"), có ví dụ ngay. Không dùng thuật ngữ như "ngôi thứ ba số ít", "nguyên mẫu", "trợ động từ"; nếu phải dùng (V3, passive) thì giải thích trước. Bài học chỉ dạy điều mà bài tập sẽ hỏi. Toàn bộ chữ dùng một font, Be Vietnam Pro; font pixel chỉ dành cho logo.

## A8. Hướng mở rộng
Navigation Missions (giới từ), Word Forge (từ loại), Messenger Missions (Reported Speech), Elite và Boss dùng bài viết câu. Chưa làm trong Phase 2A.

## A9. Boss Arena (0.4.0)
Từ 0.8.0 mỗi boss được mở bằng một mốc của The Voice Thief, xem [HUSH.md](HUSH.md).

Mục tiêu: trận đấu phải đọc được và có lựa chọn, không chỉ bấm J liên tục. Phần này thay các mục B5, B6 và B7.

| Phím | Đòn | Dùng khi |
| --- | --- | --- |
| A D, W (hoặc mũi tên, Space) | Đi, nhảy. Nhảy qua đầu boss được | Tránh sóng đất, thoát góc |
| J J J | Combo hai đấm một đá | Boss vừa ra đòn xong |
| W rồi J | Đá trên không | Boss đang bay |
| E | Power Hit: chậm, mạnh, phá thế thủ | Boss đang đỡ |
| Q | Fireball, hồi 4 giây | Boss ở xa hoặc trên cao |
| K | Block. Bấm sát lúc trúng đòn là Perfect Block: không mất máu, boss khựng lại, đá và cầu sáng bay ngược về | Cảnh báo vàng |
| L | Dodge, lướt xuyên qua boss | Cảnh báo đỏ |
| I | Skill 1: Rising Flame, đấm móc lên cao, đánh được boss đang bay (hồi 10 giây) | Boss ở gần hoặc trên cao |
| O | Skill 2: Flame Dash, lao xuyên qua boss, gây sát thương và không trúng đòn (hồi 9 giây) | Tiếp cận, thoát góc, vòng ra sau lưng |
| P | Skill 3: Fire Shield, chặn trọn một đòn bất kỳ trong 4 giây (hồi 25 giây) | Trước đòn khó |
| U | Ultimate, có câu hỏi như cũ | Đầy thanh cam |

**Nhịp trận đấu.** Boss báo trước mọi đòn bằng chữ và màu: vàng là đỡ được, đỏ là không. Ở Hard chỉ còn dấu "!". Đánh khi boss đang thủ sẵn thì yếu và làm boss phản đòn sớm hơn; đánh ngay sau đòn của boss thì đủ sát thương. Cạn thanh trắng thì boss choáng 2,5 giây và chịu 150% sát thương. Còn nửa máu thì boss nổi giận, nhanh hơn và có một đòn mới.

| Boss | Nét riêng | Cách thắng |
| --- | --- | --- |
| Volt, The Storm Runner | Mũ có mào sét, găng tay lớn; lao nhanh, gọi sét, hay đỡ | Power Hit phá thế thủ |
| Grumble, The Stone Giant | Khối đá mọc cây, đèn lồng cháy trong ngực; chậm, da đá cứng | Nhảy qua sóng đất, làm cạn thanh trắng |
| Vesper, The Moth Queen | Cánh có mắt, cầm đèn lồng bị trộm; bay, bắn cầu sáng, lao xuống | Đá trên không, Fireball, đỡ trả cầu sáng |
| Nix, The Frost Fox | Cáo trắng ba đuôi, kiếm băng; biến mất rồi chém từ sau lưng, mưa băng nhọn | Giữ Block hoặc bật Fire Shield |
| Bramble, The Thorn King | Hoa ăn thịt tay dây leo gai; đánh xa, rễ trồi lên, nở hoa để hồi máu | Đánh ngay khi hoa nở (HIT NOW!) |
| Rivet, The Clockwork Knight | Hiệp sĩ máy có chìa khóa vặn ở lưng; khiên chặn 70% sát thương phía trước, xoay người chậm | Flame Dash xuyên qua rồi đánh từ sau lưng |

**Học tiếng Anh.** Vẫn chỉ hỏi khi người chơi tự bấm Ultimate, tối đa 3 câu mỗi trận. Câu hỏi lấy từ mọi chủ điểm và dạng bài, các chủ điểm thay phiên nhau, ưu tiên chủ điểm đã học trong Dojo; câu vừa gặp được nhớ lại sau khi đóng trang. Câu chọn đáp án và câu tự gõ xen kẽ nhau. Câu tự gõ chấm như trong Dojo, được thử 3 lần, cũng có 30 giây. Nếu game không chắc câu đúng hay sai thì không báo sai và Ultimate mạnh 80%. Bài cần gõ khi hiện ở dạng chọn đáp án (phương án sai soạn tay trong `content/arena-traps.json`) không tính là bằng chứng biết viết câu. Chữ BLOCK, JUMP, DODGE, MOVE, HIT NOW, BREAK được gặp lại liên tục và gắn với hành động, nên được đọc mà không cần dừng trận.

**Cân bằng** (mô phỏng 30 trận mỗi mức): chỉ bấm J thắng được ở Easy, gần như luôn thua ở Hard; ở Normal thua phần lớn với Volt, Grumble, Vesper, Nix nhưng còn thắng khoảng nửa số trận với Rivet và 80% với Bramble. Bấm liên tục mọi skill thắng hầu hết ở Normal và 7–57% ở Hard. Người chơi biết đỡ và nhảy thắng đa số trận ở Normal. Số thật phải lấy từ chơi thử.

## A11. Game phiêu lưu "Hush" (0.6.0)
Xem [HUSH.md](HUSH.md) về luật chơi, cách sửa nội dung và số liệu. Các quyết định của James:
- Kiến thức không gắn với chapter: mọi chủ điểm được dùng trong cả ba chapter. Độ khó tăng bằng tỷ lệ câu tự gõ (30%, 50%, 65%), và khoảng 40% câu hỏi chọn từ chủ điểm em hay sai.
- Chọn 1 trong 4 hệ trước khi chơi. J, K, L không đổi, I, O, P, U theo hệ.
- Quái rớt đồ 10%. Rương 50% trang bị, 50% xu hoặc bình máu.
- Ultimate có câu tự gõ, 30 giây, hết giờ thì phản đòn.

## A10. Hướng tương lai: Free Battle và Learning Campaign (chưa làm, EF-008)
Hiện Boss Arena là **một** chế độ dùng chung cho cả giải trí lẫn ôn tập. Về sau nên tách thành hai, vì hai mục tiêu cần luật khác nhau.

| | Free Battle | Learning Campaign |
| --- | --- | --- |
| Mục đích | Chơi vì thích, tập tay | Dùng tiếng Anh để đi tiếp |
| Câu hỏi | Tắt được; không bắt buộc | Có mục tiêu học rõ cho từng trận, lấy từ chủ điểm đang học và bài đến hạn ôn |
| Chọn boss, độ khó | Tự do | Theo lộ trình; độ khó chiến đấu vẫn do người chơi chọn |
| Điều kiện đi tiếp | Không có | Bằng chứng học tập (tự làm đúng, đúng ở ngữ cảnh mới), không phải số lần thắng |
| Thua trận | Chơi lại | Chơi lại, không mất tiến độ học |
| Ghi nhận | Fighter XP, dấu sao boss | Thêm câu trả lời vào lịch sử học |

Nguyên tắc giữ cho cả hai:
- Thắng boss không bao giờ được tính là thành thạo tiếng Anh, và trả lời sai không làm thua trận.
- Độ khó của boss không phụ thuộc trình độ tiếng Anh.
- Câu hỏi chỉ xuất hiện khi trận đã dừng.
- Cùng Combat Engine và boss; khác nhau ở cấu hình trận và nơi chọn câu hỏi, không viết engine thứ hai.

Cần James quyết định trước khi làm: Campaign có khóa boss theo chủ điểm không, và Free Battle có mặc định tắt câu hỏi không.

# B. Battle Arena (Phase 1)

Triết lý: **game first, education integrated**.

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
- Trận đấu đóng băng khi trả lời. Có 30 giây cho cả hai lần chọn (`answerSeconds`); đồng hồ dừng khi hiện giải thích. Hết giờ: hiện đáp án, boss đánh bật Ultimate về và người chơi mất 50% sát thương Ultimate (30 HP, có thể thua); boss không mất máu. Không ghi là lỗi tiếng Anh nếu chưa chọn sai.
- Ultimate xong thì đánh tiếp ngay tại chỗ, không đếm ngược. Boss nghỉ một nhịp ngắn trước khi hành động.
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
