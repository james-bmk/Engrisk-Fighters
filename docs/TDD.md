# Engrisk Fighters: Technical Design Document

Cập nhật 2026-12-30. ERD và bảng dữ liệu: [ERD.md](ERD.md).

## 0. Phase 2A: phần học
```
content/learning/*.json   mỗi file một chủ điểm: lesson, checks, exercises
content/skill-tree.json   các nhánh; chủ điểm có file thì mở, chưa có thì Coming Soon
content/missions/*.json   các bước của nhiệm vụ
src/core/learning/        text (chuẩn hóa), grade (chấm), evidence (tìm lỗi chắc chắn), attempt (hint, mức trợ giúp), progress (mastery)
src/core/mission/         nhiệm vụ: đến đâu, xảy ra gì
src/data/                 LearningRepository, ProgressRepository (bản local-trial)
src/app/                  study (Dojo, bài tập), adventure (nhiệm vụ)
src/game/                 villageScene, pixelArt
```
Không thêm dependency. Combat Engine không đổi.

### Cách chấm câu tự gõ
1. Ô trống hoặc đang bật bộ gõ tiếng Việt: mời gõ lại, không tính lượt.
2. Chuẩn hóa: chữ hoa, khoảng trắng, dấu câu, contractions, chính tả Anh/Mỹ, số (6 và six). **Không** chuẩn hóa -s/-es, thì, V3, giới từ hay mạo từ.
3. Khớp `answers` (viết gọn bằng `{a|b|}`): **Correct**.
4. Vi phạm luật chắc chắn: **Incorrect** kèm giải thích. Gồm thiếu dấu nháy, chép lại câu gốc, sai chính tả một từ, `checks` của chủ điểm, thiếu ý trong `must`, thiếu giới từ.
5. Còn lại với câu tự viết: **Needs review**. Với Fill in the Blank thì là Incorrect, vì đáp án là tập đóng.

Với câu tự viết, thiếu cụm trong `needs` chưa đủ để chấm sai: `evidence.ts` phải thấy chính lỗi đó (sai am/is/are, sai dạng động từ, đảo sai thứ tự). Không thấy thì là Needs review. Tương tự, thiếu cụm trong `must` chỉ bị chấm sai khi câu chỉ bớt từ so với đáp án. Có thêm từ khác có thể mang ý đó ("the children" thay cho "the students") thì là Needs review. Với Fill in the Blank, phần còn lại của câu đã cố định nên thiếu là sai.

`checks` là dữ liệu: `{ "needs": "$sb $v3", "say": "..." }`. `needs` phải có, `avoid` không được có, `$...` lấy từ `slots` của từng câu.

### Thêm chủ điểm mới
Chép một file trong `content/learning/`, sửa `id` cho trùng `id` trong `skill-tree.json`, chạy `npm test`. Test tự kiểm tra mọi đáp án được chấp nhận, không đáp án nào vi phạm luật của chính nó, và gợi ý thô không được chấm đúng.

### Lịch ôn và từ vựng
`schedule.ts` tính lịch Leitner trực tiếp từ lịch sử trả lời nên không cần lưu thêm dữ liệu. `vocabulary.ts` tự tạo ba bài cho mỗi từ trong `content/vocabulary.json`; thêm từ mới cần có `example` chứa đúng từ đó và `use` là câu mới có `_____`.

### Dữ liệu tạm và Phase 3
Tiến trình nằm trong `localStorage` (`engrisk-fighters:trial-progress:v1`), chấm ở client, học sinh sửa được, nên **không phải hồ sơ chính thức**. Mỗi bài xong là một `AnswerRecord` có id riêng, phiên bản câu hỏi, câu trả lời, các lần sai, kết quả và mức trợ giúp, khớp với `answer_history`. Phase 3 thay ProgressRepository bằng bản Supabase và chuyển chấm lên server.

## 0b. Boss Arena (0.4.0)
```
content/bosses.json       chỉ số và bộ đòn của từng boss (thêm đòn, chỉnh sát thương ở đây)
content/combat.json       đòn của người chơi, nhảy, đỡ, né, thanh trắng
content/ai.json           ba mức độ khó: nhịp nghỉ, thời gian báo trước, sát thương
src/core/combat/engine.ts luật: người chơi, boss, vật bay (hazards). Không biết gì về hình ảnh
src/core/ai/ai.ts         boss chọn đòn nào theo khoảng cách
src/game/painter.ts       vẽ tay chân, khối đá, cánh có ba tông màu và viền
src/game/fighters/*.ts    mỗi nhân vật một file: các tư thế chính, máy tự vẽ hình ở giữa
src/game/animation.ts     trạng thái trận đấu thành hình cần hiện
src/game/stages.ts, fx.ts sân đấu, hiệu ứng
```
`FighterArt` (`frames`, `anchor`) là chỗ để thay bằng sprite sheet thật sau này. Boss mới cần: một mục trong `bosses.json`, một file trong `fighters/` có hình trùng tên từng đòn, một sân trong `stages.ts`. Tiến trình thêm trường `bosses`; bản lưu cũ vẫn mở được.

## 0c. Hush (0.6.0)
| Phần | File |
| --- | --- |
| Nội dung: hệ, quái, đồ, bản đồ, cốt truyện | `content/hush/*.json` |
| Luật thuần, không cần Phaser: đánh nhau, đồ, bản đồ, lưu game, tiến trình truyện | `src/core/hush/` |
| Nối luật, truyện, câu hỏi và màn hình | `src/app/hush.ts` |
| Vẽ | `src/game/hush/` |
| Giao diện | `src/ui/hush.ts`, `src/ui/hush.css` |

- Lưu trong `progress.hush` ở trình duyệt, cùng chỗ với tiến trình học. Người chơi cũ có `null` và không mất gì.
- Skill và đòn của quái ghép từ các mảnh nhỏ (`shot`, `zone`, `dash`, `guard`...), nên thêm skill thường chỉ cần sửa JSON.
- Mỗi màn hình hội thoại hay câu hỏi chạy trong `hold()`, xếp hàng để hai việc xảy ra cùng lúc không đè nhau.
- `tests/e2e/hushBot.ts` là người chơi giả lập dùng bàn phím, đi hết truyện. Test đảm bảo không có chỗ kẹt đường.

## 1. Stack và tương thích đã kiểm tra
| Package | Phiên bản khóa | Ghi chú |
| --- | --- | --- |
| phaser | 4.3.0 | Build và E2E chạy trên Chromium |
| typescript | 7.1.2 | `tsc --noEmit` chạy được. Chưa dùng công cụ cần compiler API (ví dụ typescript-eslint) |
| vite | 8.4.6 | Cần Node ^20.19 hoặc >=22.12 |
| vitest | 5.1.2 | Cần Node ^22.12 |
| @playwright/test | 1.63.0 | Không phải bản mới nhất; khớp Chromium có sẵn trong môi trường phát triển |
| vite-plugin-singlefile | 2.3.4 | Gói game thành một file HTML |

Supabase (Auth, Postgres, RLS, Edge Functions) thêm ở Phase 3, sẽ kiểm tra tương thích lúc đó.

## 2. Kiến trúc
```
content/*.json        dữ liệu và thông số (rules, combat, AI, từ vựng, ngữ pháp)
src/core/             TypeScript thuần: không Phaser, DOM hay database
  combat/  ai/  questions/  challenge/
src/data/             ContentRepository (Phase 1: local JSON)
src/app/              MatchController nối combat với learning; keyboard input
src/game/             Phaser: chỉ vẽ trạng thái và hiệu ứng
src/ui/               HTML overlay, HUD, chữ giao diện
```
Combat mô phỏng ở nhịp cố định 60 tick/giây, deterministic. `step()` trả event; engine không biết gì về tiếng Anh. Khi có `ultimateRequested`, controller mở challenge rồi gọi `resolveUltimate(power)`. Hitbox là khoảng cách theo trục ngang; khi có nhảy (nếu có) sẽ đổi sang hộp 2D.

## 3. Mastery với câu hỏi nhiều knowledge concepts
- Mỗi question version có đúng **một concept `primary`** (điều câu hỏi thật sự kiểm tra) và 0..n `supporting`.
- Chỉ primary được lên hoặc lùi hộp Leitner và cho XP.
- Supporting chỉ tăng `seen` và `last_seen_at`. Trả lời sai không kéo supporting xuống vì không biết em sai ở đâu; đúng cũng không được tính là đã nhớ.
- Muốn đánh giá một concept supporting thì viết câu hỏi có nó làm primary.

## 4. Bảo toàn concept của từng question version
`question_versions` và `question_version_concepts` bất biến: sửa câu hỏi hoặc đổi concept là tạo version mới. Mỗi lần trả lời còn chép liên kết vào `answer_concepts`, kể cả câu vocabulary tự sinh (không có version, nội dung đã hỏi nằm trong `snapshot`). Concept không bị xóa.

## 5. Server grading và offline gameplay
Quy tắc: **offline thì chơi được, nhưng không học tính điểm.**
- Online: server giữ đáp án, chấm, ghi nhận. Client chỉ nhận đề và lựa chọn; hint được xin qua server nên `hint_used` không do client khai.
- Không mở được challenge (offline, server lỗi): Ultimate dùng `unchallengedPower`, không hỏi, không ghi mastery. Không gửi đáp án xuống client.
- Mất mạng giữa lúc trả lời: gửi lại cùng `attempt_id`; nếu vẫn lỗi thì Ultimate dùng `unchallengedPower`, câu trả lời nằm trong hàng đợi và được chấm khi có mạng.
- Trận offline: `battle_history` xếp hàng gửi sau với `client_battle_id`.
- Phase 1 chấm ở client vì chưa có database và không lưu tiến trình.

## 6. Idempotency
| Dữ liệu | Khóa duy nhất |
| --- | --- |
| Answer submission | (student_id, attempt_id, try_no) |
| XP event | (student_id, source_key): `answer:<attempt_id>`, `battle:<client_battle_id>`, `concept:<id>:<ngày server>` |
| Battle result | (student_id, client_battle_id) |

Gửi lại trả về đúng kết quả đã lưu, không ghi thêm.

## 7. Nhất quán giữa Answer History, Mastery và XP
Edge Function chấm bài rồi gọi một Postgres function, chạy trong **một transaction**: insert `answer_history` (`on conflict do nothing`; nếu trùng thì dừng) → `answer_concepts` → khóa dòng `knowledge_mastery` (`for update`) và cập nhật → insert `xp_events` → cộng `player_progress`. Lỗi ở bước nào thì không ghi gì.

## 8. Nhiều thiết bị
Server là nơi duy nhất ghi tiến trình. Client không upload trạng thái tổng (không ghi đè XP hay mastery), chỉ gửi sự kiện. Cộng XP bằng `xp = xp + n`; khóa dòng khi cập nhật mastery; "đến hạn" tính theo giờ server, nên câu trả lời gửi muộn hoặc trùng ngày không làm lên hộp hai lần. Mỗi lần mở app tải lại trạng thái.

## 9. Authentication và security (Phase 3)
Giáo viên tạo tài khoản học sinh (username và mật khẩu), tắt tự đăng ký, chỉ lưu nickname, xin phụ huynh đồng ý trước. RLS trên mọi bảng; học sinh chỉ đọc dữ liệu của mình và không ghi trực tiếp; service role key chỉ ở Edge Function. Repo public nên không chứa dữ liệu thật, backup hay secret.

## 10. Teacher Lite (Phase 6)
Quản lý nội dung (thêm, sửa, tắt, import CSV có kiểm tra và phát hiện trùng) và bốn báo cáo dạng bảng, không biểu đồ phức tạp:
1. Kiến thức đã học (mastery có `seen > 0`).
2. Kiến thức thường sai (theo `wrong / seen`).
3. Mức độ thành thạo (hộp hiện tại).
4. Kiến thức cần ôn (`next_review_at` đã đến).

## 11. Testing và deployment
Vitest cho `core/`; Playwright mở chính file build và chơi. CI chạy trên mọi PR và đính kèm file chơi thử. Build `--mode e2e` có test hook, build thường không có. Chưa deploy đâu. Staging/production và migration chỉ làm khi được duyệt.
