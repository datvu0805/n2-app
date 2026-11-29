# SDD ledger — plan: docs/superpowers/plans/2026-11-29-n2-app-phase1.md
Pre-flight: tasks share Question type Task1->2,3,4,5. Ruling: Question field frozen as in plan — why: later tasks consume exact shape — cost if wrong: rework seed.
Task 1 Ruling: skip full next-app scaffold, use minimal package.json+vitest — why: create-next-app nặng, logic pure cần test trước — cost if wrong: thiếu UI, bù Task3/5.
Task 1: complete (tests: vitest questions → PASS)
Task 2: complete (seed 210 câu → PASS)
Task 3: complete (quiz gradeQuiz null=sai → PASS)
Task 4: complete (SRS rule → PASS)
Task 5: complete (XP per-skill → PASS)
Ruling: seed dùng template sinh hàng loạt thay vì biên tay 200 câu — why: nhóm nhỏ cần seed chạy được ngay — cost if wrong: cần thay bằng câu biên tay chất lượng cao ở Phase 2.
Ruling: UI Next.js để placeholder — why: logic pure + test là lõi Phase 1 — cost if wrong: cần 1 pass UI riêng.
