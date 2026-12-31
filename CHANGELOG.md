# Changelog

## 0.8.0 (chờ duyệt)
- Boss Arena: mỗi boss bị khóa cho tới khi em làm xong một mốc của The Voice Thief. Ô boss ghi rõ chapter và việc cần làm. Boss đã mở hoặc đã thắng trước đây vẫn mở, kể cả khi bắt đầu game mới.
- Ba bản đồ ngoài trời rộng hơn khoảng một nửa về phía đông: Old Farm, Lake Camp, Old Watchtower, mỗi nơi có lửa trại, người dân và rương.
- Nhiều quái hơn ở cả chín khu vực.
- 10 side quest có người giao, mục tiêu trên màn hình, dấu trên bản đồ và bảng Quests (phím Q).
- Mũi tên mục tiêu không còn nhảy qua lại khi có hai mục tiêu cách đều nhau.

## 0.7.0 (chờ duyệt)
- Ô Adventure ở Main Menu nay là The Voice Thief. Nút đỏ được gộp vào ô này, khi đã có game đang chơi thì ô hiện tên nhân vật và Level.
- Gỡ hai nhiệm vụ cũ "The Lantern Gate" và "The Golden Drum". Fighter XP, bài đã học, lịch sử trả lời và Notebook của em được giữ nguyên.

## 0.6.0 (chờ duyệt)
- Game phiêu lưu "Hush: The Voice Thief": ba chapter, 9 khu vực (ba vùng ngoài trời, sáu hang và đền), cutscene mở đầu nối thẳng vào game, hai kết cục.
- Chọn 1 trong 4 hệ (Fire, Water, Earth, Wind) và đặt tên. Mỗi hệ có I, O, P và Ultimate U riêng. J, K, L giữ nguyên.
- 9 loại quái thường, 3 quái lớn trong hang, 3 boss (The Bell Keeper, Masked Kai, Hush).
- Túi đồ 24 ô, 4 ô mặc, 15 món, 3 độ hiếm, 6 khả năng đặc biệt. Quái rớt đồ 10%. Rương luôn có quà: 50% trang bị, 50% xu hoặc bình máu.
- Mở rương, cứu dân làng, mở cửa rune và dùng Ultimate đều cần tiếng Anh. Câu hỏi lấy từ mọi chủ điểm trong cả ba chapter, chapter sau có nhiều câu tự gõ hơn.
- Trả lời sai ở rương: xem đáp án, đọc lại bài nếu muốn, rồi thử câu khác, không mất gì. Ultimate vẫn có đồng hồ 30 giây và phản đòn khi hết giờ.
- QA của PR 9: câu tự gõ mà game chưa chấm được không mở rương, cửa hay cứu người nữa, em trả lời thêm một câu chọn đáp án có gợi ý. Túi đầy thì món đồ nằm lại trong rương và được lưu, không mất khi tải lại trang. Trong Hush, câu chưa chấm được chỉ cho Ultimate 50% sức mạnh.
- Ổn định trước khi duyệt: phím đang giữ vẫn có tác dụng khi qua cửa hoặc sau hội thoại. XP, xu và số quái đã hạ được lưu ngay sau mỗi con quái. Chọn "kết cục khác" rồi đóng trang thì vẫn chọn lại được. Câu chưa chấm được không còn mang nhãn "tự làm" trong lịch sử trả lời. Trả lời đúng nhờ gợi ý không xóa một chủ điểm khỏi danh sách còn yếu. Kết quả chủ điểm và lịch sử câu hỏi được lưu ngay khi câu hỏi kết thúc (BUG-03).
- Lửa trại để hồi máu, đầy lại 3 bình máu và đi nhanh giữa các nơi. Thua thì tỉnh lại ở lửa trại, không mất gì. Thua hai lần liên tiếp thì quái đánh nhẹ hơn.

## 0.5.0 (chờ duyệt)
- Ba boss mới, mỗi boss có hình, sân đấu và chiêu riêng: Nix (biến mất, chém sau lưng), Bramble (nở hoa hồi máu), Rivet (khiên phía trước, yếu sau lưng). Tổng cộng sáu boss.
- Ba skill mới cho Blaze: Rising Flame (I), Flame Dash (O), Fire Shield (P), có ô báo hồi chiêu trên màn hình.
- Đổi phím: Power Hit sang E, Fireball sang Q. J, K, L, U giữ nguyên.
- Màn chọn boss xếp hai hàng.
- Câu hỏi Ultimate lấy từ cả 11 chủ điểm và nhiều dạng (nghĩa của từ, điền vào câu, chọn câu đúng, viết lại câu), các chủ điểm thay phiên nhau và câu cũ không quay lại sớm.
- Ultimate có cả câu hỏi tự gõ, xen kẽ với câu chọn đáp án.

## 0.4.1 (chờ duyệt)
- Câu hỏi Ultimate có đồng hồ 30 giây. Hết giờ thì hiện đáp án, boss phản đòn và người chơi mất 50% sát thương của Ultimate.
- Sau Ultimate trận đấu tiếp tục ngay, không đếm 3-2-1.

## 0.4.0 (chờ duyệt)
- Boss Arena: ba boss có hình dáng, bộ đòn, điểm yếu và sân đấu riêng (Volt, Grumble, Vesper). Màn chọn boss, đánh dấu boss đã thắng.
- Blaze trong trận được vẽ lại, cùng tóc, băng đầu, khăn và quần áo như ở Adventure.
- Combat mới: combo J J J, Power Hit, Fireball, nhảy và đá trên không, Perfect Block, phá thế thủ, thanh trắng (làm boss choáng), boss nổi giận khi còn nửa máu.
- Boss luôn báo trước đòn: vàng đỡ được, đỏ phải nhảy hoặc né.
- EF-007: boss nổi giận với mọi nguồn sát thương khi còn nửa máu, kể cả Ultimate.
- Ultimate mới: Phoenix Strike. Số câu hỏi trong trận không tăng.

## 0.3.0 (chờ duyệt)
- Daily Warm-up khi mở game vào ngày mới, theo lịch 1, 3, 7, 14, 30 ngày.
- 5 chủ điểm mới (Present Simple, Present Continuous, Past Simple, Comparatives, At/On/In), luyện 20 từ vựng, thêm bài cho 4 chủ điểm cũ.
- Nhiệm vụ thứ hai "The Golden Drum". Battle Arena hỏi kiến thức đã học trong Dojo.
- Sửa theo QA: mức thành thạo cần bằng chứng áp dụng và giảm khi có lỗi gần đây (EF-003); câu tiếng Anh đúng không bị chấm sai, kể cả khi thiếu cụm từ mẫu nhưng có thể đã nói ý đó bằng cách khác (EF-004); giữ dấu ngoặc trong câu trả lời (EF-005); Warm-up ưu tiên bài đến hạn (EF-006).

## 0.2.0 (Phase 2A, chờ duyệt)
- Main Menu ba chế độ: Adventure, Dojo, Battle Arena.
- Adventure Mission "The Lantern Gate" trên bản đồ pixel art mới.
- English Skill Tree 8 nhánh, 4 chủ điểm mở; Fill in the Blank, Sentence Building, Sentence Transformation.
- Chấm Correct, Incorrect, Needs review; hint nhiều mức; Notebook; tiến trình lưu tạm trên trình duyệt.

## 0.1.0 (Phase 1, chưa phát hành)
- Vertical slice: Blaze đấu AI Volt, move, attack, block, dodge, Ultimate.
- Ultimate Challenge Multiple Choice: 20 từ vựng và First Conditional.
- GDD, TDD, ERD, Roadmap và hướng dẫn chơi thử.
