// グローバル状態
let currentTab = 'next';
let timerInterval = null;
let timerSeconds = 0;
let isTimerRunning = false;

// 初期化
document.addEventListener('DOMContentLoaded', () => {
    setupTabs();
    loadTab('next');
});

// タブの設定
function setupTabs() {
    const tabButtons = document.querySelectorAll('.tab-button');
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tab = button.dataset.tab;
            
            // アクティブクラスの切り替え
            tabButtons.forEach(btn => btn.classList.remove('tab-active'));
            button.classList.add('tab-active');
            
            // タブコンテンツの読み込み
            loadTab(tab);
        });
    });
}

// タブコンテンツの読み込み
function loadTab(tab) {
    currentTab = tab;
    const contentArea = document.getElementById('content-area');
    
    switch(tab) {
        case 'next':
            loadNextWorkout();
            break;
        case 'record':
            loadRecordForm();
            break;
        case 'history':
            loadHistory();
            break;
        case 'timer':
            loadTimer();
            break;
        case 'stats':
            loadStats();
            break;
    }
}

// 次回トレーニングの表示
async function loadNextWorkout() {
    const contentArea = document.getElementById('content-area');
    contentArea.innerHTML = '<div class="text-center py-8"><i class="fas fa-spinner fa-spin text-4xl text-blue-600"></i></div>';
    
    try {
        const response = await axios.get('/api/next-program');
        const { program, exercises } = response.data.data;
        
        let html = `
            <div class="bg-white rounded-lg shadow-md p-6">
                <h2 class="text-2xl font-bold text-gray-800 mb-4">
                    <i class="fas fa-bullseye mr-2 text-green-600"></i>
                    次回のトレーニング: ${program.name}
                </h2>
                <p class="text-gray-600 mb-6">以下のメニューを実施してください</p>
                
                <div class="space-y-4">
        `;
        
        exercises.forEach((ex, index) => {
            html += `
                <div class="border-l-4 border-blue-500 bg-blue-50 p-4 rounded">
                    <div class="flex items-start justify-between">
                        <div class="flex-1">
                            <h3 class="text-lg font-semibold text-gray-800">
                                ${index + 1}. ${ex.name}
                            </h3>
                            <p class="text-sm text-gray-600">${ex.category} / ${ex.description || ''}</p>
                            <p class="text-lg text-blue-600 font-semibold mt-2">
                                目標: ${ex.target_sets}セット × ${ex.target_reps}回
                            </p>
                        </div>
                        <button 
                            onclick="quickRecord(${ex.id}, '${ex.name}', ${ex.target_sets}, ${ex.target_reps})"
                            class="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg ml-4">
                            <i class="fas fa-check mr-1"></i>完了
                        </button>
                    </div>
                </div>
            `;
        });
        
        html += `
                </div>
                
                <div class="mt-6 pt-6 border-t">
                    <button onclick="loadTab('timer')" class="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg mr-3">
                        <i class="fas fa-clock mr-2"></i>タイマー起動
                    </button>
                    <button onclick="loadTab('record')" class="bg-gray-600 hover:bg-gray-700 text-white px-6 py-3 rounded-lg">
                        <i class="fas fa-edit mr-2"></i>手動で記録
                    </button>
                </div>
            </div>
        `;
        
        contentArea.innerHTML = html;
    } catch (error) {
        contentArea.innerHTML = `
            <div class="bg-red-50 border border-red-200 rounded-lg p-6">
                <p class="text-red-800"><i class="fas fa-exclamation-triangle mr-2"></i>データの読み込みに失敗しました</p>
            </div>
        `;
    }
}

// クイック記録（今日の日付で記録）
async function quickRecord(exerciseId, exerciseName, sets, reps) {
    const today = new Date().toISOString().split('T')[0];
    
    const weight = prompt(`${exerciseName}の重量を入力してください（kg、自重の場合は空白）:`);
    
    try {
        await axios.post('/api/workout-logs', {
            exercise_id: exerciseId,
            sets: sets,
            reps: reps,
            weight: weight ? parseFloat(weight) : null,
            workout_date: today,
            notes: ''
        });
        
        alert('記録しました！');
        loadNextWorkout();
    } catch (error) {
        alert('記録に失敗しました');
    }
}

// 記録フォームの表示
async function loadRecordForm() {
    const contentArea = document.getElementById('content-area');
    contentArea.innerHTML = '<div class="text-center py-8"><i class="fas fa-spinner fa-spin text-4xl text-blue-600"></i></div>';
    
    try {
        const response = await axios.get('/api/exercises');
        const exercises = response.data.data;
        
        // カテゴリ別にグループ化
        const byCategory = {};
        exercises.forEach(ex => {
            if (!byCategory[ex.category]) {
                byCategory[ex.category] = [];
            }
            byCategory[ex.category].push(ex);
        });
        
        let html = `
            <div class="bg-white rounded-lg shadow-md p-6">
                <h2 class="text-2xl font-bold text-gray-800 mb-6">
                    <i class="fas fa-plus-circle mr-2 text-blue-600"></i>
                    トレーニング記録
                </h2>
                
                <form id="record-form" class="space-y-4">
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-2">種目</label>
                        <select id="exercise-select" class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" required>
                            <option value="">種目を選択してください</option>
        `;
        
        Object.keys(byCategory).sort().forEach(category => {
            html += `<optgroup label="${category}">`;
            byCategory[category].forEach(ex => {
                html += `<option value="${ex.id}">${ex.name}</option>`;
            });
            html += `</optgroup>`;
        });
        
        html += `
                        </select>
                    </div>
                    
                    <div class="grid grid-cols-2 gap-4">
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">セット数</label>
                            <input type="number" id="sets-input" min="1" value="3" class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" required>
                        </div>
                        <div>
                            <label class="block text-sm font-semibold text-gray-700 mb-2">回数（1セット）</label>
                            <input type="number" id="reps-input" min="1" value="10" class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" required>
                        </div>
                    </div>
                    
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-2">重量（kg）</label>
                        <input type="number" id="weight-input" step="0.5" placeholder="自重の場合は空白" class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent">
                    </div>
                    
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-2">実施日</label>
                        <input type="date" id="date-input" value="${new Date().toISOString().split('T')[0]}" class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent" required>
                    </div>
                    
                    <div>
                        <label class="block text-sm font-semibold text-gray-700 mb-2">メモ</label>
                        <textarea id="notes-input" rows="3" placeholder="調子、気づいたことなど" class="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"></textarea>
                    </div>
                    
                    <button type="submit" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg">
                        <i class="fas fa-save mr-2"></i>記録を保存
                    </button>
                </form>
            </div>
        `;
        
        contentArea.innerHTML = html;
        
        // フォーム送信処理
        document.getElementById('record-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const exerciseId = document.getElementById('exercise-select').value;
            const sets = parseInt(document.getElementById('sets-input').value);
            const reps = parseInt(document.getElementById('reps-input').value);
            const weight = document.getElementById('weight-input').value;
            const date = document.getElementById('date-input').value;
            const notes = document.getElementById('notes-input').value;
            
            try {
                await axios.post('/api/workout-logs', {
                    exercise_id: parseInt(exerciseId),
                    sets: sets,
                    reps: reps,
                    weight: weight ? parseFloat(weight) : null,
                    workout_date: date,
                    notes: notes || null
                });
                
                alert('記録しました！');
                loadHistory();
            } catch (error) {
                alert('記録に失敗しました');
            }
        });
        
    } catch (error) {
        contentArea.innerHTML = `
            <div class="bg-red-50 border border-red-200 rounded-lg p-6">
                <p class="text-red-800"><i class="fas fa-exclamation-triangle mr-2"></i>データの読み込みに失敗しました</p>
            </div>
        `;
    }
}

// 履歴の表示
async function loadHistory() {
    const contentArea = document.getElementById('content-area');
    contentArea.innerHTML = '<div class="text-center py-8"><i class="fas fa-spinner fa-spin text-4xl text-blue-600"></i></div>';
    
    try {
        const response = await axios.get('/api/workout-logs?limit=50');
        const logs = response.data.data;
        
        let html = `
            <div class="bg-white rounded-lg shadow-md p-6">
                <h2 class="text-2xl font-bold text-gray-800 mb-6">
                    <i class="fas fa-history mr-2 text-purple-600"></i>
                    トレーニング履歴
                </h2>
        `;
        
        if (logs.length === 0) {
            html += `
                <p class="text-gray-600 text-center py-8">まだ記録がありません</p>
            `;
        } else {
            // 日付でグループ化
            const byDate = {};
            logs.forEach(log => {
                if (!byDate[log.workout_date]) {
                    byDate[log.workout_date] = [];
                }
                byDate[log.workout_date].push(log);
            });
            
            Object.keys(byDate).sort().reverse().forEach(date => {
                const dateLogs = byDate[date];
                html += `
                    <div class="mb-6 border-b pb-4">
                        <h3 class="text-lg font-semibold text-gray-800 mb-3">
                            <i class="fas fa-calendar mr-2"></i>${date}
                        </h3>
                        <div class="space-y-2">
                `;
                
                dateLogs.forEach(log => {
                    html += `
                        <div class="bg-gray-50 p-3 rounded-lg">
                            <div class="flex justify-between items-start">
                                <div>
                                    <span class="font-semibold text-gray-800">${log.exercise_name}</span>
                                    <span class="text-sm text-gray-500 ml-2">(${log.exercise_category})</span>
                                    <p class="text-blue-600 font-semibold mt-1">
                                        ${log.sets}セット × ${log.reps}回
                                        ${log.weight ? ` @ ${log.weight}kg` : ''}
                                    </p>
                                    ${log.notes ? `<p class="text-sm text-gray-600 mt-1">${log.notes}</p>` : ''}
                                </div>
                            </div>
                        </div>
                    `;
                });
                
                html += `
                        </div>
                    </div>
                `;
            });
        }
        
        html += `</div>`;
        contentArea.innerHTML = html;
        
    } catch (error) {
        contentArea.innerHTML = `
            <div class="bg-red-50 border border-red-200 rounded-lg p-6">
                <p class="text-red-800"><i class="fas fa-exclamation-triangle mr-2"></i>データの読み込みに失敗しました</p>
            </div>
        `;
    }
}

// タイマーの表示
function loadTimer() {
    const contentArea = document.getElementById('content-area');
    
    let html = `
        <div class="bg-white rounded-lg shadow-md p-6">
            <h2 class="text-2xl font-bold text-gray-800 mb-6">
                <i class="fas fa-clock mr-2 text-orange-600"></i>
                インターバルタイマー
            </h2>
            
            <div class="text-center mb-8">
                <div id="timer-display" class="timer-display text-6xl text-gray-800 mb-6">
                    00:00
                </div>
                
                <div class="space-x-3 mb-6">
                    <button id="timer-start" class="bg-green-600 hover:bg-green-700 text-white px-8 py-3 rounded-lg font-semibold text-lg">
                        <i class="fas fa-play mr-2"></i>スタート
                    </button>
                    <button id="timer-pause" class="bg-yellow-600 hover:bg-yellow-700 text-white px-8 py-3 rounded-lg font-semibold text-lg" disabled>
                        <i class="fas fa-pause mr-2"></i>一時停止
                    </button>
                    <button id="timer-reset" class="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-lg font-semibold text-lg">
                        <i class="fas fa-redo mr-2"></i>リセット
                    </button>
                </div>
            </div>
            
            <div class="border-t pt-6">
                <h3 class="text-lg font-semibold text-gray-800 mb-4">クイック設定</h3>
                <div class="grid grid-cols-3 gap-3">
                    <button onclick="setTimer(60)" class="bg-blue-100 hover:bg-blue-200 text-blue-800 py-3 rounded-lg font-semibold">
                        1分
                    </button>
                    <button onclick="setTimer(90)" class="bg-blue-100 hover:bg-blue-200 text-blue-800 py-3 rounded-lg font-semibold">
                        1分30秒
                    </button>
                    <button onclick="setTimer(120)" class="bg-blue-100 hover:bg-blue-200 text-blue-800 py-3 rounded-lg font-semibold">
                        2分
                    </button>
                    <button onclick="setTimer(180)" class="bg-blue-100 hover:bg-blue-200 text-blue-800 py-3 rounded-lg font-semibold">
                        3分
                    </button>
                    <button onclick="setTimer(300)" class="bg-blue-100 hover:bg-blue-200 text-blue-800 py-3 rounded-lg font-semibold">
                        5分
                    </button>
                    <button onclick="setTimer(600)" class="bg-blue-100 hover:bg-blue-200 text-blue-800 py-3 rounded-lg font-semibold">
                        10分
                    </button>
                </div>
            </div>
        </div>
    `;
    
    contentArea.innerHTML = html;
    
    // タイマーボタンのイベント設定
    document.getElementById('timer-start').addEventListener('click', startTimer);
    document.getElementById('timer-pause').addEventListener('click', pauseTimer);
    document.getElementById('timer-reset').addEventListener('click', resetTimer);
    
    updateTimerDisplay();
}

function setTimer(seconds) {
    timerSeconds = seconds;
    isTimerRunning = false;
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    updateTimerDisplay();
    document.getElementById('timer-start').disabled = false;
    document.getElementById('timer-pause').disabled = true;
}

function startTimer() {
    if (isTimerRunning) return;
    
    isTimerRunning = true;
    document.getElementById('timer-start').disabled = true;
    document.getElementById('timer-pause').disabled = false;
    
    timerInterval = setInterval(() => {
        timerSeconds++;
        updateTimerDisplay();
    }, 1000);
}

function pauseTimer() {
    if (!isTimerRunning) return;
    
    isTimerRunning = false;
    clearInterval(timerInterval);
    timerInterval = null;
    
    document.getElementById('timer-start').disabled = false;
    document.getElementById('timer-pause').disabled = true;
}

function resetTimer() {
    isTimerRunning = false;
    timerSeconds = 0;
    
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
    
    updateTimerDisplay();
    document.getElementById('timer-start').disabled = false;
    document.getElementById('timer-pause').disabled = true;
}

function updateTimerDisplay() {
    const minutes = Math.floor(timerSeconds / 60);
    const seconds = timerSeconds % 60;
    const display = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    
    const displayElement = document.getElementById('timer-display');
    if (displayElement) {
        displayElement.textContent = display;
    }
}

// 統計情報の表示
async function loadStats() {
    const contentArea = document.getElementById('content-area');
    contentArea.innerHTML = '<div class="text-center py-8"><i class="fas fa-spinner fa-spin text-4xl text-blue-600"></i></div>';
    
    try {
        const response = await axios.get('/api/stats');
        const stats = response.data.data;
        
        let html = `
            <div class="bg-white rounded-lg shadow-md p-6">
                <h2 class="text-2xl font-bold text-gray-800 mb-6">
                    <i class="fas fa-chart-bar mr-2 text-green-600"></i>
                    統計情報
                </h2>
                
                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                    <div class="bg-blue-50 rounded-lg p-6 text-center">
                        <i class="fas fa-calendar-alt text-4xl text-blue-600 mb-2"></i>
                        <p class="text-sm text-gray-600">総トレーニング日数</p>
                        <p class="text-3xl font-bold text-gray-800">${stats.total_days}</p>
                    </div>
                    
                    <div class="bg-green-50 rounded-lg p-6 text-center">
                        <i class="fas fa-list-ol text-4xl text-green-600 mb-2"></i>
                        <p class="text-sm text-gray-600">総セット数</p>
                        <p class="text-3xl font-bold text-gray-800">${stats.total_sets}</p>
                    </div>
                    
                    <div class="bg-purple-50 rounded-lg p-6 text-center">
                        <i class="fas fa-clock text-4xl text-purple-600 mb-2"></i>
                        <p class="text-sm text-gray-600">最終トレーニング</p>
                        <p class="text-lg font-bold text-gray-800">${stats.last_workout_date || '記録なし'}</p>
                    </div>
                </div>
                
                <h3 class="text-xl font-semibold text-gray-800 mb-4">部位別統計</h3>
                <div class="space-y-3">
        `;
        
        if (stats.by_category && stats.by_category.length > 0) {
            const maxSets = Math.max(...stats.by_category.map(c => c.total_sets));
            
            stats.by_category.forEach(category => {
                const percentage = (category.total_sets / maxSets) * 100;
                html += `
                    <div class="border rounded-lg p-4">
                        <div class="flex justify-between items-center mb-2">
                            <span class="font-semibold text-gray-800">${category.category}</span>
                            <span class="text-sm text-gray-600">
                                ${category.total_sets}セット / ${category.workout_days}日
                            </span>
                        </div>
                        <div class="w-full bg-gray-200 rounded-full h-3">
                            <div class="bg-blue-600 h-3 rounded-full" style="width: ${percentage}%"></div>
                        </div>
                    </div>
                `;
            });
        } else {
            html += `<p class="text-gray-600 text-center py-4">まだ記録がありません</p>`;
        }
        
        html += `
                </div>
            </div>
        `;
        
        contentArea.innerHTML = html;
        
    } catch (error) {
        contentArea.innerHTML = `
            <div class="bg-red-50 border border-red-200 rounded-lg p-6">
                <p class="text-red-800"><i class="fas fa-exclamation-triangle mr-2"></i>データの読み込みに失敗しました</p>
            </div>
        `;
    }
}
