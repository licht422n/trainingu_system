-- トレーニング種目のマスターテーブル
CREATE TABLE IF NOT EXISTS exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL, -- 部位（胸、背中、脚、腕、肩、腹筋など）
  description TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- トレーニング記録テーブル
CREATE TABLE IF NOT EXISTS workout_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exercise_id INTEGER NOT NULL,
  sets INTEGER NOT NULL, -- セット数
  reps INTEGER NOT NULL, -- 1セットあたりの回数
  weight REAL, -- 重量（kg、自重の場合はNULL）
  workout_date DATE NOT NULL,
  notes TEXT, -- メモ
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (exercise_id) REFERENCES exercises(id)
);

-- トレーニングプログラム（ローテーション管理）
CREATE TABLE IF NOT EXISTS workout_programs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, -- プログラム名（例：胸の日、背中の日）
  day_of_week INTEGER, -- 曜日（0=日曜、6=土曜、NULL=曜日固定なし）
  rotation_order INTEGER, -- ローテーション順序
  is_active BOOLEAN DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- プログラムに含まれる種目
CREATE TABLE IF NOT EXISTS program_exercises (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  program_id INTEGER NOT NULL,
  exercise_id INTEGER NOT NULL,
  target_sets INTEGER NOT NULL, -- 目標セット数
  target_reps INTEGER NOT NULL, -- 目標回数
  order_index INTEGER NOT NULL, -- 種目の順序
  FOREIGN KEY (program_id) REFERENCES workout_programs(id),
  FOREIGN KEY (exercise_id) REFERENCES exercises(id)
);

-- インデックス作成
CREATE INDEX IF NOT EXISTS idx_workout_logs_date ON workout_logs(workout_date);
CREATE INDEX IF NOT EXISTS idx_workout_logs_exercise ON workout_logs(exercise_id);
CREATE INDEX IF NOT EXISTS idx_program_exercises_program ON program_exercises(program_id);

-- 初期データ：基本的なトレーニング種目
INSERT INTO exercises (name, category, description) VALUES
  ('ベンチプレス', '胸', '胸の基本種目'),
  ('インクラインベンチプレス', '胸', '上部胸の種目'),
  ('ダンベルフライ', '胸', '胸の仕上げ種目'),
  ('スクワット', '脚', '脚の基本種目'),
  ('レッグプレス', '脚', '脚の補助種目'),
  ('レッグカール', '脚', 'ハムストリングス'),
  ('デッドリフト', '背中', '背中の基本種目'),
  ('ラットプルダウン', '背中', '広背筋の種目'),
  ('ベントオーバーロー', '背中', '背中の厚みの種目'),
  ('ショルダープレス', '肩', '肩の基本種目'),
  ('サイドレイズ', '肩', '側部三角筋'),
  ('バーベルカール', '腕', '二頭筋'),
  ('ダンベルカール', '腕', '二頭筋'),
  ('トライセプスエクステンション', '腕', '三頭筋'),
  ('クランチ', '腹筋', '腹直筋'),
  ('レッグレイズ', '腹筋', '下腹部'),
  ('プランク', '腹筋', '体幹トレーニング');

-- 初期データ：サンプルプログラム
INSERT INTO workout_programs (name, rotation_order, is_active) VALUES
  ('胸の日', 1, 1),
  ('背中の日', 2, 1),
  ('脚の日', 3, 1);

-- プログラムに種目を紐付け
INSERT INTO program_exercises (program_id, exercise_id, target_sets, target_reps, order_index) VALUES
  -- 胸の日
  (1, 1, 3, 10, 1), -- ベンチプレス
  (1, 2, 3, 10, 2), -- インクラインベンチプレス
  (1, 3, 3, 12, 3), -- ダンベルフライ
  
  -- 背中の日
  (2, 7, 3, 8, 1),  -- デッドリフト
  (2, 8, 3, 10, 2), -- ラットプルダウン
  (2, 9, 3, 10, 3), -- ベントオーバーロー
  
  -- 脚の日
  (3, 4, 4, 10, 1), -- スクワット
  (3, 5, 3, 12, 2), -- レッグプレス
  (3, 6, 3, 12, 3); -- レッグカール
