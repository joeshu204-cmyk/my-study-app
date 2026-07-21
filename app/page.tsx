"use client";

import React, { useState, useEffect, useRef } from "react";

// --- 型定義 ---
interface Task {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  completed: boolean;
  type: "normal" | "review";
  detailType?: "new" | "review_1" | "review_3" | "review_7";
  bookTitle?: string;
  contentStr?: string;
}

interface Goal {
  id: string;
  bookTitle: string;
  totalPages: number;
  unit: string;
  targetDate: string; // YYYY-MM-DD
  dailyPages: number;
}

interface StudyLog {
  id: string;
  date: string; // YYYY-MM-DD
  bookTitle: string;
  minutes: number;
}

// 教材ごとのグラフ用カラーパレット
const BOOK_COLORS = [
  "bg-emerald-500",
  "bg-amber-500",
  "bg-blue-500",
  "bg-purple-500",
  "bg-rose-500",
  "bg-cyan-500",
  "bg-indigo-500",
  "bg-teal-500",
];

const getBookColor = (bookName: string, allBooks: string[]): string => {
  const index = allBooks.indexOf(bookName);
  return BOOK_COLORS[index % BOOK_COLORS.length] || "bg-slate-400";
};

// --- 日本時間 (JST) で YYYY-MM-DD を取得するヘルパー ---
const getTodayStr = (): string => {
  const formatter = new Intl.DateTimeFormat("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(new Date());
  const year = parts.find((p) => p.type === "year")?.value;
  const month = parts.find((p) => p.type === "month")?.value;
  const day = parts.find((p) => p.type === "day")?.value;
  return `${year}-${month}-${day}`;
};

export default function StudyApp() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [studyLogs, setStudyLogs] = useState<StudyLog[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);

  // アクティブタブ ('todo' | 'timer' | 'record')
  const [activeTab, setActiveTab] = useState<"todo" | "timer" | "record">("todo");

  // マウント後に localStorage から読み込む
  useEffect(() => {
    const savedTasks = localStorage.getItem("study_app_tasks");
    if (savedTasks) setTasks(JSON.parse(savedTasks));

    const savedGoals = localStorage.getItem("study_app_goals");
    if (savedGoals) setGoals(JSON.parse(savedGoals));

    const savedLogs = localStorage.getItem("study_app_logs");
    if (savedLogs) setStudyLogs(JSON.parse(savedLogs));

    setIsInitialized(true);
  }, []);

  // タスク追加フォーム
  const [newTitle, setNewTitle] = useState("");
  const [newDueDate, setNewDueDate] = useState("");

  // 目標設定フォーム
  const [bookTitle, setBookTitle] = useState("");
  const [totalPages, setTotalPages] = useState<number | "">("");
  const [unit, setUnit] = useState("p");
  const [customUnit, setCustomUnit] = useState("");
  const [targetDate, setTargetDate] = useState("");

  // 勉強時間記録フォーム（自由記述 ＆ 編集用ID）
  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [logBookTitle, setLogBookTitle] = useState("");
  const [logMinutes, setLogMinutes] = useState<number | "">(30);
  const [logDate, setLogDate] = useState("");

  // ポモドーロタイマー関連
  const [timerMode, setTimerMode] = useState<"30-5" | "60-10">("30-5");
  const [isBreak, setIsBreak] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // --- localStorage への保存 ---
  useEffect(() => {
    if (!isInitialized) return;
    localStorage.setItem("study_app_tasks", JSON.stringify(tasks));
  }, [tasks, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    localStorage.setItem("study_app_goals", JSON.stringify(goals));
  }, [goals, isInitialized]);

  useEffect(() => {
    if (!isInitialized) return;
    localStorage.setItem("study_app_logs", JSON.stringify(studyLogs));
  }, [studyLogs, isInitialized]);

  // 初期化：今日の日付を設定
  useEffect(() => {
    const today = getTodayStr();
    setNewDueDate(today);
    setLogDate(today);
  }, []);

  // --- 音声再生 (Web Audio API) ---
  const playBeep = () => {
    if (isMuted) return;
    try {
      const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } catch {
      // ブラウザ制限対策
    }
  };

  // --- タイマー処理 ---
  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            playBeep();
            if (!isBreak) {
              setIsBreak(true);
              const breakMinutes = timerMode === "30-5" ? 5 : 10;
              return breakMinutes * 60;
            } else {
              setIsBreak(false);
              const workMinutes = timerMode === "30-5" ? 30 : 60;
              return workMinutes * 60;
            }
          }
          return prev - 1;
        });
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, isBreak, timerMode, isMuted]);

  const handleModeChange = (mode: "30-5" | "60-10") => {
    setTimerMode(mode);
    setIsRunning(false);
    setIsBreak(false);
    setTimeLeft(mode === "30-5" ? 30 * 60 : 60 * 60);
  };

  const toggleTimer = () => setIsRunning(!isRunning);

  const resetTimer = () => {
    setIsRunning(false);
    setIsBreak(false);
    const workMinutes = timerMode === "30-5" ? 30 : 60;
    setTimeLeft(workMinutes * 60);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // --- 日付の計算ヘルパー ---
  const addDays = (dateStr: string, days: number): string => {
    const date = new Date(dateStr);
    date.setDate(date.getDate() + days);
    const formatter = new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.formatToParts(date);
    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;
    return `${year}-${month}-${day}`;
  };

  const getGraphDays = (): string[] => {
    const base = getTodayStr();
    return Array.from({ length: 7 }, (_, i) => addDays(base, i - 6));
  };

  const getWeekDays = (): string[] => {
    const base = getTodayStr();
    return Array.from({ length: 7 }, (_, i) => addDays(base, i));
  };

  const getDayOfWeekLabel = (dateStr: string): string => {
    const days = ["日", "月", "火", "水", "木", "金", "土"];
    return days[new Date(dateStr).getDay()];
  };

  // --- タスク操作 ---
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDueDate) return;

    const newTask: Task = {
      id: crypto.randomUUID(),
      title: newTitle.trim(),
      dueDate: newDueDate,
      completed: false,
      type: "normal",
      detailType: "new",
    };

    setTasks((prev) => [...prev, newTask]);
    setNewTitle("");
  };

  const handleToggleTask = (id: string) => {
    setTasks((prevTasks) =>
      prevTasks.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  // --- 目標設定・週間計画自動生成 ---
  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookTitle.trim() || !totalPages || !targetDate) return;

    const selectedUnit = unit === "custom" ? customUnit.trim() || "単位" : unit;

    const todayStrVal = getTodayStr();
    const today = new Date(todayStrVal);
    today.setHours(0, 0, 0, 0);
    const target = new Date(targetDate);
    target.setHours(0, 0, 0, 0);

    const diffTime = target.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    if (diffDays <= 0) {
      alert("目標期日は今日以降の日付を指定してください。");
      return;
    }

    const pagesPerDay = Math.ceil(Number(totalPages) / diffDays);
    const currentBookTitle = bookTitle.trim();

    const newGoal: Goal = {
      id: crypto.randomUUID(),
      bookTitle: currentBookTitle,
      totalPages: Number(totalPages),
      unit: selectedUnit,
      targetDate,
      dailyPages: pagesPerDay,
    };

    setGoals((prev) => [...prev, newGoal]);

    const generatedTasks: Task[] = [];
    let currentPage = 1;

    for (let i = 0; i < diffDays; i++) {
      const startP = currentPage;
      const endP = Math.min(currentPage + pagesPerDay - 1, Number(totalPages));
      if (startP > Number(totalPages)) break;

      const contentStr =
        startP === endP ? `${startP}${selectedUnit}` : `${startP}〜${endP}${selectedUnit}`;

      const baseDate = addDays(todayStrVal, i);

      generatedTasks.push({
        id: crypto.randomUUID(),
        title: `📖 ${currentBookTitle} (${contentStr})`,
        dueDate: baseDate,
        completed: false,
        type: "normal",
        detailType: "new",
        bookTitle: currentBookTitle,
        contentStr: contentStr,
      });

      generatedTasks.push({
        id: crypto.randomUUID(),
        title: `🔄 【翌日復習】${currentBookTitle} (${contentStr})`,
        dueDate: addDays(baseDate, 1),
        completed: false,
        type: "review",
        detailType: "review_1",
        bookTitle: currentBookTitle,
        contentStr: contentStr,
      });

      generatedTasks.push({
        id: crypto.randomUUID(),
        title: `🔄 【3日後復習】${currentBookTitle} (${contentStr})`,
        dueDate: addDays(baseDate, 3),
        completed: false,
        type: "review",
        detailType: "review_3",
        bookTitle: currentBookTitle,
        contentStr: contentStr,
      });

      generatedTasks.push({
        id: crypto.randomUUID(),
        title: `🔄 【7日後復習】${currentBookTitle} (${contentStr})`,
        dueDate: addDays(baseDate, 7),
        completed: false,
        type: "review",
        detailType: "review_7",
        bookTitle: currentBookTitle,
        contentStr: contentStr,
      });

      currentPage = endP + 1;
    }

    setTasks((prev) => [...prev, ...generatedTasks]);

    setBookTitle("");
    setTotalPages("");
    setTargetDate("");
  };

  const handleDeleteGoal = (id: string, titleToDel: string) => {
    setGoals((prev) => prev.filter((g) => g.id !== id));
    setTasks((prev) => prev.filter((t) => t.bookTitle !== titleToDel));
  };

  // --- 勉強時間ログ操作（追加・編集・削除） ---
  const handleAddOrUpdateLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!logBookTitle.trim() || !logMinutes || !logDate) return;

    if (editingLogId) {
      // 編集モードの場合の更新
      setStudyLogs((prev) =>
        prev.map((log) =>
          log.id === editingLogId
            ? { ...log, bookTitle: logBookTitle.trim(), minutes: Number(logMinutes), date: logDate }
            : log
        )
      );
      setEditingLogId(null);
    } else {
      // 新規追加
      const newLog: StudyLog = {
        id: crypto.randomUUID(),
        date: logDate,
        bookTitle: logBookTitle.trim(),
        minutes: Number(logMinutes),
      };
      setStudyLogs((prev) => [newLog, ...prev]);
    }

    setLogMinutes(30);
    setLogBookTitle("");
  };

  const handleEditLogClick = (log: StudyLog) => {
    setEditingLogId(log.id);
    setLogBookTitle(log.bookTitle);
    setLogMinutes(log.minutes);
    setLogDate(log.date);
  };

  const handleCancelEdit = () => {
    setEditingLogId(null);
    setLogBookTitle("");
    setLogMinutes(30);
    setLogDate(getTodayStr());
  };

  const handleDeleteLog = (id: string) => {
    setStudyLogs((prev) => prev.filter((l) => l.id !== id));
    if (editingLogId === id) {
      handleCancelEdit();
    }
  };

  const todayStr = getTodayStr();
  const weekDays = getWeekDays();
  const todayTasks = tasks.filter((t) => t.dueDate === todayStr);

  // グラフ用データ集計
  const graphDays = getGraphDays();
  const allRecordedBooks = Array.from(new Set(studyLogs.map((l) => l.bookTitle)));

  const graphLogs = studyLogs.filter((l) => graphDays.includes(l.date));
  let totalGraphMinutes = 0;
  const bookTotalMinutes: { [book: string]: number } = {};

  graphLogs.forEach((log) => {
    totalGraphMinutes += log.minutes;
    bookTotalMinutes[log.bookTitle] = (bookTotalMinutes[log.bookTitle] || 0) + log.minutes;
  });

  const sortedGraphBooks = Object.entries(bookTotalMinutes).sort((a, b) => b[1] - a[1]);

  const dailyTotals = graphDays.map((day) => {
    return graphLogs
      .filter((l) => l.date === day)
      .reduce((sum, l) => sum + l.minutes, 0);
  });
  const maxDayMinutes = Math.max(...dailyTotals, 360);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-4 sm:p-8 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* ヘッダー */}
        <header className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Study Planner Pro
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              目標の日割り計算 × 週間計画スケジューラー ＋ 学習時間レコード
            </p>
          </div>
        </header>

        {/* 🗂️ ブラウザ風タブナビゲーション */}
        <div className="flex border-b border-slate-200 bg-slate-200/60 p-1 rounded-t-xl gap-1">
          <button
            onClick={() => setActiveTab("todo")}
            className={`flex-1 py-2.5 px-4 text-sm font-semibold rounded-t-lg transition flex items-center justify-center gap-2 ${
              activeTab === "todo"
                ? "bg-white text-indigo-600 shadow-xs border-t-2 border-indigo-600"
                : "text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            }`}
          >
            <span>📅</span> TODO ＋ 計画
          </button>
          <button
            onClick={() => setActiveTab("timer")}
            className={`flex-1 py-2.5 px-4 text-sm font-semibold rounded-t-lg transition flex items-center justify-center gap-2 ${
              activeTab === "timer"
                ? "bg-white text-indigo-600 shadow-xs border-t-2 border-indigo-600"
                : "text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            }`}
          >
            <span>⏱️</span> タイマー
          </button>
          <button
            onClick={() => setActiveTab("record")}
            className={`flex-1 py-2.5 px-4 text-sm font-semibold rounded-t-lg transition flex items-center justify-center gap-2 ${
              activeTab === "record"
                ? "bg-white text-indigo-600 shadow-xs border-t-2 border-indigo-600"
                : "text-slate-600 hover:bg-slate-200 hover:text-slate-900"
            }`}
          >
            <span>📊</span> 勉強時間記録
          </button>
        </div>

        {/* 📋 タブ1：TODO ＋ 計画 */}
        {activeTab === "todo" && (
          <div className="space-y-6 animate-fadeIn">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* 左側：今日のタスク一覧 */}
              <div className="lg:col-span-2 space-y-6">
                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                      <span>📅</span> 今日のタスク一覧
                      <span className="text-xs bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full border border-indigo-100">
                        {todayStr}
                      </span>
                    </h2>
                    <span className="text-xs text-slate-500">
                      {todayTasks.filter((t) => t.completed).length} / {todayTasks.length} 完了
                    </span>
                  </div>

                  <form onSubmit={handleAddTask} className="flex gap-2 mb-4">
                    <input
                      type="text"
                      placeholder="臨時のタスクを追加..."
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    />
                    <button
                      type="submit"
                      className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition active:scale-95"
                    >
                      追加
                    </button>
                  </form>

                  <div className="space-y-2">
                    {todayTasks.length === 0 ? (
                      <p className="text-center py-8 text-sm text-slate-400 border border-dashed border-slate-200 rounded-lg">
                        今日の予定はありません 🎉
                      </p>
                    ) : (
                      todayTasks.map((task) => (
                        <div
                          key={task.id}
                          className={`flex items-center justify-between p-3 rounded-lg border transition ${
                            task.completed
                              ? "bg-slate-50 border-slate-200 text-slate-400"
                              : task.type === "review"
                              ? "bg-amber-50/60 border-amber-200 text-amber-900"
                              : "bg-white border-slate-200 text-slate-700"
                          }`}
                        >
                          <label className="flex items-center gap-3 flex-1 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={task.completed}
                              onChange={() => handleToggleTask(task.id)}
                              className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 transition"
                            />
                            <span className={`text-sm ${task.completed ? "line-through text-slate-400" : "font-medium"}`}>
                              {task.title}
                            </span>
                          </label>
                          <button
                            onClick={() => handleDeleteTask(task.id)}
                            className="text-slate-400 hover:text-rose-500 p-1 text-xs transition"
                          >
                            ✕
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* 右側：目標設定フォーム */}
              <div className="space-y-6">
                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
                  <h2 className="text-md font-semibold text-slate-800 flex items-center gap-2">
                    <span>🎯</span> 新しい参考書の計画を追加
                  </h2>
                  <form onSubmit={handleAddGoal} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">参考書名</label>
                      <input
                        type="text"
                        placeholder="例: 必携英単語 LEAP"
                        value={bookTitle}
                        onChange={(e) => setBookTitle(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">総数</label>
                        <input
                          type="number"
                          placeholder="例: 200"
                          value={totalPages}
                          onChange={(e) => setTotalPages(e.target.value === "" ? "" : Number(e.target.value))}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">単位</label>
                        <select
                          value={unit}
                          onChange={(e) => setUnit(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none bg-white"
                        >
                          <option value="p">ページ (p)</option>
                          <option value="語">語</option>
                          <option value="講">講</option>
                          <option value="問">問</option>
                          <option value="Lesson">Lesson</option>
                          <option value="custom">直接入力...</option>
                        </select>
                      </div>
                    </div>

                    {unit === "custom" && (
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">単位を入力</label>
                        <input
                          type="text"
                          placeholder="例: 章, dayなど"
                          value={customUnit}
                          onChange={(e) => setCustomUnit(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">目標期日</label>
                      <input
                        type="date"
                        value={targetDate}
                        onChange={(e) => setTargetDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium py-2 rounded-lg transition"
                    >
                      計画表にマッピングする
                    </button>
                  </form>
                </div>

                <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                  <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">設定中の参考書</h2>
                  <div className="space-y-2">
                    {goals.length === 0 ? (
                      <p className="text-xs text-slate-400">現在設定されている参考書はありません。</p>
                    ) : (
                      goals.map((g) => (
                        <div key={g.id} className="p-3 bg-slate-50 border border-slate-100 rounded-lg relative text-xs">
                          <p className="font-bold text-slate-800">{g.bookTitle}</p>
                          <p className="text-slate-500 mt-0.5">
                            総数: {g.totalPages}{g.unit} / 1日目安: {g.dailyPages}{g.unit}
                          </p>
                          <button
                            onClick={() => handleDeleteGoal(g.id, g.bookTitle)}
                            className="absolute top-3 right-3 text-slate-400 hover:text-rose-500"
                          >
                            ✕
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 下部：週間計画スケジュール */}
            <section className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
              <h2 className="text-lg font-semibold text-slate-800 mb-4 flex items-center gap-2">
                <span>📊</span> 週間計画スケジュール（今日からの7日間）
              </h2>

              <table className="w-full border-collapse border border-slate-200 text-xs min-w-[800px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border border-slate-200 p-2 w-32 font-semibold">参考書名</th>
                    <th className="border border-slate-200 p-2 w-24 font-semibold">学習内容</th>
                    {weekDays.map((day) => (
                      <th key={day} className={`border border-slate-200 p-2 text-center ${day === todayStr ? "bg-indigo-50 text-indigo-700" : ""}`}>
                        <div>{day.slice(5)}</div>
                        <div className="text-[10px] font-normal">({getDayOfWeekLabel(day)})</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {goals.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-8 text-slate-400 border border-slate-200 bg-slate-50/50">
                        右上のフォームから参考書を登録すると、ここに1週間の計画表が自動生成されます！
                      </td>
                    </tr>
                  ) : (
                    goals.map((goal) => {
                      const types: { key: "new" | "review_1" | "review_3" | "review_7"; label: string; color: string }[] = [
                        { key: "new", label: "新規学習", color: "bg-emerald-50 text-emerald-800 font-medium" },
                        { key: "review_1", label: "翌日復習", color: "bg-blue-50 text-blue-800" },
                        { key: "review_3", label: "3日後復習", color: "bg-amber-50 text-amber-800" },
                        { key: "review_7", label: "7日後復習", color: "bg-purple-50 text-purple-800" },
                      ];

                      return types.map((t, idx) => (
                        <tr key={`${goal.id}-${t.key}`} className="hover:bg-slate-50/50 transition">
                          {idx === 0 && (
                            <td rowSpan={4} className="border border-slate-200 p-3 font-bold bg-slate-50 text-slate-800 align-middle text-center border-b-2">
                              {goal.bookTitle}
                            </td>
                          )}
                          <td className={`border border-slate-200 p-2 text-center border-b ${idx === 3 ? "border-b-2" : ""}`}>
                            <span className={`px-1.5 py-0.5 rounded text-[10px] ${t.color}`}>{t.label}</span>
                          </td>
                          {weekDays.map((day) => {
                            const matched = tasks.find(
                              (task) => task.bookTitle === goal.bookTitle && task.dueDate === day && task.detailType === t.key
                            );
                            return (
                              <td
                                key={day}
                                className={`border border-slate-200 p-2 text-center text-[11px] border-b ${idx === 3 ? "border-b-2" : ""} ${
                                  day === todayStr ? "bg-indigo-50/20" : ""
                                }`}
                              >
                                {matched ? (
                                  <div className="font-semibold text-slate-700 bg-white border border-slate-200 rounded p-1 shadow-2xs">
                                    {matched.contentStr}
                                  </div>
                                ) : (
                                  <span className="text-slate-300">-</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ));
                    })
                  )}
                </tbody>
              </table>
            </section>
          </div>
        )}

        {/* ⏱️ タブ2：タイマー */}
        {activeTab === "timer" && (
          <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm max-w-2xl mx-auto space-y-8 animate-fadeIn">
            <div className="text-center space-y-2">
              <span className={`inline-block text-xs font-bold px-3 py-1 rounded-full ${isBreak ? "bg-emerald-100 text-emerald-800" : "bg-indigo-100 text-indigo-800"}`}>
                {isBreak ? "☕ 休憩タイム" : "🔥 集中タイム"}
              </span>
              <div className="text-7xl font-extrabold tracking-wider font-mono text-slate-900 my-4">
                {formatTime(timeLeft)}
              </div>
              <p className="text-xs text-slate-400">設定モード: {timerMode === "30-5" ? "30分集中 / 5分休憩" : "60分集中 / 10分休憩"}</p>
            </div>

            <div className="flex flex-col items-center gap-4">
              <div className="flex bg-slate-100 p-1.5 rounded-xl text-sm font-medium">
                <button
                  onClick={() => handleModeChange("30-5")}
                  className={`px-5 py-2 rounded-lg transition ${timerMode === "30-5" ? "bg-white text-slate-800 shadow-xs font-bold" : "text-slate-500 hover:text-slate-800"}`}
                >
                  30分 / 5分
                </button>
                <button
                  onClick={() => handleModeChange("60-10")}
                  className={`px-5 py-2 rounded-lg transition ${timerMode === "60-10" ? "bg-white text-slate-800 shadow-xs font-bold" : "text-slate-500 hover:text-slate-800"}`}
                >
                  60分 / 10分
                </button>
              </div>

              <div className="flex items-center gap-3 w-full max-w-md justify-center">
                <button
                  onClick={toggleTimer}
                  className={`flex-1 py-3 rounded-xl text-base font-bold text-white transition active:scale-95 shadow-md ${
                    isRunning ? "bg-amber-500 hover:bg-amber-600" : "bg-indigo-600 hover:bg-indigo-700"
                  }`}
                >
                  {isRunning ? "一時停止" : "スタート"}
                </button>

                <button
                  onClick={resetTimer}
                  className="px-5 py-3 rounded-xl text-sm font-medium border border-slate-300 hover:bg-slate-50 transition"
                >
                  リセット
                </button>

                <button
                  onClick={() => setIsMuted(!isMuted)}
                  className={`p-3 rounded-xl border text-sm transition ${
                    isMuted ? "bg-rose-50 border-rose-200 text-rose-600" : "bg-slate-50 border-slate-200 text-slate-600"
                  }`}
                  title={isMuted ? "通知音: OFF" : "通知音: ON"}
                >
                  {isMuted ? "🔇" : "🔔"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 📊 タブ3：勉強時間記録 */}
        {activeTab === "record" && (
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6 animate-fadeIn">
            {/* 上部サマリー */}
            <div className="grid grid-cols-2 gap-4 border border-slate-200 rounded-xl overflow-hidden bg-slate-50 text-center">
              <div className="p-4 bg-white border-r border-slate-200">
                <p className="text-xs text-slate-400 font-semibold uppercase">直近7日間の総勉強時間</p>
                <p className="text-2xl font-extrabold text-slate-900 mt-1 font-mono">
                  {Math.floor(totalGraphMinutes / 60)}時間 {totalGraphMinutes % 60}分
                </p>
              </div>
              <div className="p-4 bg-white">
                <p className="text-xs text-slate-400 font-semibold uppercase">登録されている教材数</p>
                <p className="text-2xl font-extrabold text-indigo-600 mt-1 font-mono">
                  {allRecordedBooks.length} <span className="text-xs font-normal text-slate-600">教材</span>
                </p>
              </div>
            </div>

            {/* 縦型積み上げグラフエリア */}
            <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">学習時間 (直近7日間推移)</h3>
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {sortedGraphBooks.map(([bookTitle]) => (
                    <span key={bookTitle} className="flex items-center gap-1.5 bg-white px-2 py-0.5 rounded border border-slate-200">
                      <span className={`w-2.5 h-2.5 rounded-full ${getBookColor(bookTitle, allRecordedBooks)}`}></span>
                      <span className="font-semibold text-slate-700">{bookTitle}</span>
                    </span>
                  ))}
                </div>
              </div>

              <div className="relative h-64 border-b border-l border-slate-300 flex items-end justify-between px-2 sm:px-8 pt-6 pb-2">
                <div className="absolute inset-x-0 bottom-12 border-t border-slate-200/80 pointer-events-none"></div>
                <div className="absolute inset-x-0 bottom-24 border-t border-slate-200/80 pointer-events-none"></div>
                <div className="absolute inset-x-0 bottom-36 border-t border-slate-200/80 pointer-events-none"></div>
                <div className="absolute inset-x-0 bottom-48 border-t border-slate-200/80 pointer-events-none"></div>

                {graphDays.map((day) => {
                  const dayLogs = graphLogs.filter((l) => l.date === day);
                  const dayTotalMin = dayLogs.reduce((sum, l) => sum + l.minutes, 0);
                  const isToday = day === todayStr;

                  return (
                    <div key={day} className="flex flex-col items-center h-full justify-end z-10 w-10 sm:w-16 group">
                      <div className="opacity-0 group-hover:opacity-100 transition absolute -top-2 bg-slate-900 text-white text-[10px] px-1.5 py-0.5 rounded shadow whitespace-nowrap z-20 pointer-events-none">
                        {Math.floor(dayTotalMin / 60)}h {dayTotalMin % 60}m
                      </div>

                      <div className="w-6 sm:w-9 bg-slate-200/50 rounded-t flex flex-col-reverse overflow-hidden min-h-[4px]" style={{ height: '200px' }}>
                        {dayLogs.map((log) => {
                          const heightPercent = maxDayMinutes > 0 ? (log.minutes / maxDayMinutes) * 100 : 0;
                          return (
                            <div
                              key={log.id}
                              className={`w-full transition-all ${getBookColor(log.bookTitle, allRecordedBooks)}`}
                              style={{ height: `${heightPercent}%`, minHeight: log.minutes > 0 ? '4px' : '0px' }}
                              title={`${log.bookTitle}: ${log.minutes}分`}
                            ></div>
                          );
                        })}
                      </div>

                      <span className={`text-[11px] mt-2 font-mono ${isToday ? "font-bold text-indigo-600 bg-indigo-50 px-1 rounded" : "text-slate-500"}`}>
                        {day.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 下部：履歴 ＆ 追加・編集フォーム */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* 左側：履歴一覧（編集・削除ボタン付き） */}
              <div className="lg:col-span-2 space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">学習記録の履歴</h3>
                <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                  {studyLogs.length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">記録はまだありません。右側のフォームから追加してみましょう！</p>
                  ) : (
                    studyLogs.map((log) => {
                      const isEditing = editingLogId === log.id;
                      return (
                        <div
                          key={log.id}
                          className={`flex items-center justify-between border px-3 py-2 rounded-lg text-xs shadow-2xs transition ${
                            isEditing ? "bg-indigo-50/60 border-indigo-300 ring-1 ring-indigo-300" : "bg-white border-slate-200"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className={`w-2.5 h-2.5 rounded-full ${getBookColor(log.bookTitle, allRecordedBooks)}`}></span>
                            <span className="text-slate-400 font-mono text-[11px]">{log.date}</span>
                            <span className="font-semibold text-slate-800">{log.bookTitle}</span>
                            <span className="bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full font-mono text-[11px] font-bold">{log.minutes}分</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleEditLogClick(log)}
                              className="text-slate-500 hover:text-indigo-600 transition px-2 py-1 bg-slate-100 hover:bg-slate-200 rounded font-medium text-[10px]"
                            >
                              編集
                            </button>
                            <button
                              onClick={() => handleDeleteLog(log.id)}
                              className="text-slate-300 hover:text-rose-500 transition p-1 text-xs"
                            >
                              ✕
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 右側：勉強時間 登録／編集フォーム */}
              <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-100">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    {editingLogId ? "✏️ 記録を編集する" : "勉強時間を記録する"}
                  </h3>
                  {editingLogId && (
                    <button
                      onClick={handleCancelEdit}
                      className="text-[11px] text-rose-600 hover:underline font-medium"
                    >
                      キャンセル
                    </button>
                  )}
                </div>

                <form onSubmit={handleAddOrUpdateLog} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">教材名 / 科目（自由入力）</label>
                    <input
                      type="text"
                      placeholder="例: 河合塾 英語, 英文解釈の技術100"
                      value={logBookTitle}
                      onChange={(e) => setLogBookTitle(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none bg-white"
                      list="registered-books"
                    />
                    <datalist id="registered-books">
                      {goals.map((g) => (
                        <option key={g.id} value={g.bookTitle} />
                      ))}
                      {allRecordedBooks.map((b) => (
                        <option key={b} value={b} />
                      ))}
                    </datalist>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">勉強時間 (分)</label>
                      <input
                        type="number"
                        step="5"
                        value={logMinutes}
                        onChange={(e) => setLogMinutes(e.target.value === "" ? "" : Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">日付</label>
                      <input
                        type="date"
                        value={logDate}
                        onChange={(e) => setLogDate(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none bg-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className={`w-full text-white text-xs font-medium py-2 rounded-lg transition active:scale-95 ${
                      editingLogId ? "bg-amber-600 hover:bg-amber-700" : "bg-indigo-600 hover:bg-indigo-700"
                    }`}
                  >
                    {editingLogId ? "変更を保存する" : "記録を追加する"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}