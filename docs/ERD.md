# ERD (thiết kế cho Phase 3, chưa tạo database)

```mermaid
erDiagram
  profiles ||--o{ teacher_student_assignments : "teacher / student"
  knowledge_concepts ||--o| vocabulary : details
  knowledge_concepts ||--o| grammar_topics : details
  questions ||--|{ question_versions : has
  question_versions ||--|{ question_version_concepts : tags
  knowledge_concepts ||--o{ question_version_concepts : ""
  profiles ||--o{ answer_history : ""
  question_versions |o--o{ answer_history : ""
  answer_history ||--|{ answer_concepts : snapshot
  knowledge_concepts ||--o{ answer_concepts : ""
  profiles ||--o{ knowledge_mastery : ""
  knowledge_concepts ||--o{ knowledge_mastery : ""
  profiles ||--o| player_progress : ""
  profiles ||--o{ xp_events : ""
  profiles ||--o{ battle_history : ""
```

| Bảng | Cột chính | Ràng buộc, index |
| --- | --- | --- |
| profiles | id, nickname, role | role chỉ admin đổi |
| teacher_student_assignments | teacher_id, student_id | PK (cả hai) |
| knowledge_concepts | id, kind, unit, topic, grade, difficulty, tags, status | không xóa, chỉ đổi status |
| vocabulary | concept_id, word, part_of_speech, meaning_vi, definition_en, example, cefr | unique (lower(word), part_of_speech, meaning_vi) |
| grammar_topics | concept_id, name, explanation, structure, examples, common_mistakes | unique name |
| questions | id, status | ID ổn định |
| question_versions | id, question_id, version, type, content, options, accepted_answers, hint, explanation | bất biến; unique (question_id, version) |
| question_version_concepts | question_version_id, concept_id, role | bất biến; đúng một `primary` mỗi version |
| answer_history | id, student_id, attempt_id, try_no, question_version_id, snapshot, answer, correct, hint_used, disputed, answered_at | unique (student_id, attempt_id, try_no) |
| answer_concepts | answer_id, concept_id, role | PK (answer_id, concept_id) |
| knowledge_mastery | student_id, concept_id, box, seen, correct, wrong, hints, last_seen_at, next_review_at | PK (student_id, concept_id); index next_review_at |
| player_progress | student_id, xp | level tính từ xp |
| xp_events | student_id, source_key, amount | unique (student_id, source_key) |
| battle_history | student_id, client_battle_id, character, result, duration | unique (student_id, client_battle_id) |

## Bổ sung từ Phase 2A
- `question_versions`: thêm `stage` (recognize, construct, apply), `checks`, `must`, `slots`, `hints` (3 mức).
- `answer_history`: thay `correct` bằng `verdict` (correct, incorrect, review) và `hint_used` bằng `support` (independent, hint, retry, revealed, unfinished); thêm `teacher_verdict`, `reviewed_at`.
- Bảng mới `lessons` (concept_id, version, content) và `mission_progress` (student_id, mission_id, step, done).
