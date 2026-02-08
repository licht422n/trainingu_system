import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { basicAuth } from 'hono/basic-auth'

type Bindings = {
  DB: D1Database;
}

const app = new Hono<{ Bindings: Bindings }>()

// Basic認証の設定
app.use('*', basicAuth({
  username: 'admin',
  password: 'train1919',
  realm: '筋トレ管理システム'
}))

// CORS設定
app.use('/api/*', cors())

// トレーニング種目一覧の取得
app.get('/api/exercises', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM exercises ORDER BY category, name'
    ).all()
    return c.json({ success: true, data: results })
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// トレーニングプログラム一覧の取得
app.get('/api/programs', async (c) => {
  try {
    const { results } = await c.env.DB.prepare(
      'SELECT * FROM workout_programs WHERE is_active = 1 ORDER BY rotation_order'
    ).all()
    return c.json({ success: true, data: results })
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// 特定プログラムの詳細と種目一覧
app.get('/api/programs/:id', async (c) => {
  try {
    const id = c.req.param('id')
    
    // プログラム情報
    const program = await c.env.DB.prepare(
      'SELECT * FROM workout_programs WHERE id = ?'
    ).bind(id).first()
    
    // プログラムに含まれる種目
    const { results: exercises } = await c.env.DB.prepare(`
      SELECT 
        pe.id as program_exercise_id,
        pe.target_sets,
        pe.target_reps,
        pe.order_index,
        e.*
      FROM program_exercises pe
      JOIN exercises e ON pe.exercise_id = e.id
      WHERE pe.program_id = ?
      ORDER BY pe.order_index
    `).bind(id).all()
    
    return c.json({ 
      success: true, 
      data: { 
        program, 
        exercises 
      } 
    })
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// 次回実施すべきプログラムの取得
app.get('/api/next-program', async (c) => {
  try {
    // 最後に実施したプログラムを取得
    const lastWorkout = await c.env.DB.prepare(`
      SELECT DISTINCT wl.workout_date, wp.rotation_order
      FROM workout_logs wl
      JOIN program_exercises pe ON wl.exercise_id = pe.exercise_id
      JOIN workout_programs wp ON pe.program_id = wp.id
      ORDER BY wl.workout_date DESC
      LIMIT 1
    `).first()
    
    let nextRotationOrder = 1
    if (lastWorkout && lastWorkout.rotation_order) {
      // 次のローテーション順序を計算
      const maxRotation = await c.env.DB.prepare(
        'SELECT MAX(rotation_order) as max_order FROM workout_programs WHERE is_active = 1'
      ).first()
      
      const currentOrder = lastWorkout.rotation_order as number
      const maxOrder = maxRotation?.max_order as number || 1
      nextRotationOrder = currentOrder >= maxOrder ? 1 : currentOrder + 1
    }
    
    // 次のプログラムを取得
    const nextProgram = await c.env.DB.prepare(
      'SELECT * FROM workout_programs WHERE is_active = 1 AND rotation_order = ?'
    ).bind(nextRotationOrder).first()
    
    if (!nextProgram) {
      return c.json({ success: false, error: 'No active program found' }, 404)
    }
    
    // プログラムに含まれる種目
    const { results: exercises } = await c.env.DB.prepare(`
      SELECT 
        pe.id as program_exercise_id,
        pe.target_sets,
        pe.target_reps,
        pe.order_index,
        e.*
      FROM program_exercises pe
      JOIN exercises e ON pe.exercise_id = e.id
      WHERE pe.program_id = ?
      ORDER BY pe.order_index
    `).bind(nextProgram.id).all()
    
    return c.json({ 
      success: true, 
      data: { 
        program: nextProgram, 
        exercises 
      } 
    })
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// トレーニング記録の追加
app.post('/api/workout-logs', async (c) => {
  try {
    const body = await c.req.json()
    const { exercise_id, sets, reps, weight, workout_date, notes } = body
    
    if (!exercise_id || !sets || !reps || !workout_date) {
      return c.json({ 
        success: false, 
        error: 'exercise_id, sets, reps, workout_date are required' 
      }, 400)
    }
    
    const result = await c.env.DB.prepare(`
      INSERT INTO workout_logs (exercise_id, sets, reps, weight, workout_date, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(exercise_id, sets, reps, weight || null, workout_date, notes || null).run()
    
    return c.json({ 
      success: true, 
      data: { 
        id: result.meta.last_row_id 
      } 
    })
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// トレーニング履歴の取得（日付範囲指定可能）
app.get('/api/workout-logs', async (c) => {
  try {
    const startDate = c.req.query('start_date')
    const endDate = c.req.query('end_date')
    const limit = c.req.query('limit') || '50'
    
    let query = `
      SELECT 
        wl.*,
        e.name as exercise_name,
        e.category as exercise_category
      FROM workout_logs wl
      JOIN exercises e ON wl.exercise_id = e.id
    `
    
    const params: any[] = []
    
    if (startDate && endDate) {
      query += ' WHERE wl.workout_date BETWEEN ? AND ?'
      params.push(startDate, endDate)
    } else if (startDate) {
      query += ' WHERE wl.workout_date >= ?'
      params.push(startDate)
    } else if (endDate) {
      query += ' WHERE wl.workout_date <= ?'
      params.push(endDate)
    }
    
    query += ' ORDER BY wl.workout_date DESC, wl.created_at DESC LIMIT ?'
    params.push(parseInt(limit))
    
    const { results } = await c.env.DB.prepare(query).bind(...params).all()
    
    return c.json({ success: true, data: results })
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// 今日のトレーニング履歴
app.get('/api/workout-logs/today', async (c) => {
  try {
    const today = new Date().toISOString().split('T')[0]
    
    const { results } = await c.env.DB.prepare(`
      SELECT 
        wl.*,
        e.name as exercise_name,
        e.category as exercise_category
      FROM workout_logs wl
      JOIN exercises e ON wl.exercise_id = e.id
      WHERE wl.workout_date = ?
      ORDER BY wl.created_at DESC
    `).bind(today).all()
    
    return c.json({ success: true, data: results })
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// 統計情報の取得
app.get('/api/stats', async (c) => {
  try {
    // 総トレーニング日数
    const totalDays = await c.env.DB.prepare(`
      SELECT COUNT(DISTINCT workout_date) as count FROM workout_logs
    `).first()
    
    // 総セット数
    const totalSets = await c.env.DB.prepare(`
      SELECT SUM(sets) as count FROM workout_logs
    `).first()
    
    // 最後のトレーニング日
    const lastWorkout = await c.env.DB.prepare(`
      SELECT workout_date FROM workout_logs ORDER BY workout_date DESC LIMIT 1
    `).first()
    
    // 部位別の総セット数
    const { results: byCategory } = await c.env.DB.prepare(`
      SELECT 
        e.category,
        SUM(wl.sets) as total_sets,
        COUNT(DISTINCT wl.workout_date) as workout_days
      FROM workout_logs wl
      JOIN exercises e ON wl.exercise_id = e.id
      GROUP BY e.category
      ORDER BY total_sets DESC
    `).all()
    
    return c.json({ 
      success: true, 
      data: {
        total_days: totalDays?.count || 0,
        total_sets: totalSets?.count || 0,
        last_workout_date: lastWorkout?.workout_date || null,
        by_category: byCategory
      }
    })
  } catch (error) {
    return c.json({ success: false, error: String(error) }, 500)
  }
})

// フロントエンド用のHTMLページ
app.get('/', (c) => {
  return c.html(`
<!DOCTYPE html>
<html lang="ja">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>筋トレ管理システム</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    <style>
        .timer-display {
            font-family: 'Courier New', monospace;
            font-size: 3rem;
            font-weight: bold;
        }
        .tab-active {
            border-bottom: 3px solid #3b82f6;
            color: #3b82f6;
        }
    </style>
</head>
<body class="bg-gray-50">
    <div class="container mx-auto px-4 py-8 max-w-6xl">
        <!-- ヘッダー -->
        <div class="bg-white rounded-lg shadow-md p-6 mb-6">
            <h1 class="text-3xl font-bold text-gray-800 flex items-center">
                <i class="fas fa-dumbbell mr-3 text-blue-600"></i>
                筋トレ管理システム
            </h1>
        </div>

        <!-- タブナビゲーション -->
        <div class="bg-white rounded-lg shadow-md mb-6">
            <div class="flex border-b">
                <button class="tab-button px-6 py-4 font-semibold tab-active" data-tab="next">
                    <i class="fas fa-calendar-check mr-2"></i>次回トレーニング
                </button>
                <button class="tab-button px-6 py-4 font-semibold" data-tab="record">
                    <i class="fas fa-plus-circle mr-2"></i>記録
                </button>
                <button class="tab-button px-6 py-4 font-semibold" data-tab="history">
                    <i class="fas fa-history mr-2"></i>履歴
                </button>
                <button class="tab-button px-6 py-4 font-semibold" data-tab="timer">
                    <i class="fas fa-clock mr-2"></i>タイマー
                </button>
                <button class="tab-button px-6 py-4 font-semibold" data-tab="stats">
                    <i class="fas fa-chart-bar mr-2"></i>統計
                </button>
            </div>
        </div>

        <!-- タブコンテンツ -->
        <div id="content-area"></div>
    </div>

    <script src="https://cdn.jsdelivr.net/npm/axios@1.6.0/dist/axios.min.js"></script>
    <script src="/static/app.js"></script>
</body>
</html>
  `)
})

export default app
