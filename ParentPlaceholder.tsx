import React, { useEffect, useMemo, useState } from "react";
import type { StudentBilimSnapshot } from "../../mock/bilimClass";
import { fetchBilimClassSnapshot } from "../../mock/bilimClass";

type ParentChatMessage = {
  id: number;
  from: "teacher" | "parent";
  text: string;
  time: string;
};

const initialParentChat: ParentChatMessage[] = [
  {
    id: 1,
    from: "teacher",
    text: "Ваш ребёнок молодец в алгебре, активно отвечает на уроках.",
    time: "Пн 09:30",
  },
  {
    id: 2,
    from: "teacher",
    text: "Но пропустил 2 урока истории. Рекомендация: обсудить тайм‑менеджмент и режим сна.",
    time: "Пн 09:31",
  },
];

function computeCoinsFromSnapshot(snap: StudentBilimSnapshot) {
  const thisAvg =
    snap.weekly?.thisWeekAverage ??
    snap.subjects.reduce((a, s) => a + s.average, 0) / Math.max(1, snap.subjects.length);
  const attendanceRatio =
    snap.attendance?.totalDays ? snap.attendance.presentDays / snap.attendance.totalDays : 0.7;
  const baseCoins = Math.round(thisAvg * 80);
  const attendanceBonus = Math.round(attendanceRatio * 60);
  return Math.max(0, baseCoins + attendanceBonus);
}

function gradeComment(grade: number) {
  if (grade >= 5) return "Отлично: активно работает и уверенно решает задачи.";
  if (grade >= 4) return "Хорошо: есть мелкие ошибки, но динамика стабильная.";
  if (grade >= 3) return "Нужна поддержка: важно закрепить темы и потренироваться.";
  return "Сложный период: стоит повторить базу и получить подсказки.";
}

export function ParentPlaceholder() {
  const [snapshot, setSnapshot] = useState<StudentBilimSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [coinsAccount, setCoinsAccount] = useState(0);
  const [warning, setWarning] = useState<{ shouldWarn: boolean; message: string } | null>(null);
  const [warningLoading, setWarningLoading] = useState(false);

  const [chat, setChat] = useState<ParentChatMessage[]>(initialParentChat);
  const [text, setText] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const weakestSubject = useMemo(() => {
    if (!snapshot) return null;
    return [...snapshot.subjects].sort((a, b) => a.average - b.average)[0] ?? null;
  }, [snapshot]);

  const bestSubject = useMemo(() => {
    if (!snapshot) return null;
    return [...snapshot.subjects].sort((a, b) => b.average - a.average)[0] ?? null;
  }, [snapshot]);

  const locationText = useMemo(() => {
    if (!snapshot || !weakestSubject) return "";
    const cabinet = 300 + (weakestSubject.subject.length % 20);
    return `Сейчас: Кабинет ${cabinet} · ${weakestSubject.subject}`;
  }, [snapshot, weakestSubject]);

  const weeklyExtract = useMemo(() => {
    if (!snapshot || !weakestSubject || !bestSubject) return "";
    const missed = Math.max(0, snapshot.attendance.totalDays - snapshot.attendance.presentDays);
    const missedWord = missed === 1 ? "урок" : missed <= 4 ? "урока" : "уроков";
    return `Ваш ребёнок молодец в ${bestSubject.subject.toLowerCase()}, но пропустил ${missed} ${missedWord} по ${weakestSubject.subject.toLowerCase()}. Рекомендация: обсудить тайм‑менеджмент и добавить короткие повторения перед контрольными.`;
  }, [bestSubject, snapshot, weakestSubject]);

  const runWarning = async (snap: StudentBilimSnapshot) => {
    try {
      setWarningLoading(true);
      const res = await fetch("/api/ai/burnout-warning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshot: snap }),
      });
      if (!res.ok) throw new Error("bad status");
      const json = await res.json();
      if (typeof json?.shouldWarn === "boolean" && typeof json?.message === "string") {
        setWarning({ shouldWarn: json.shouldWarn, message: json.message });
      } else {
        setWarning({ shouldWarn: false, message: "" });
      }
    } catch {
      setWarning({ shouldWarn: false, message: "" });
    } finally {
      setWarningLoading(false);
    }
  };

  const loadSnapshot = async () => {
    setLoading(true);
    setWarning(null);
    const data = await fetchBilimClassSnapshot();
    setSnapshot(data);
    setCoinsAccount(computeCoinsFromSnapshot(data));
    setLoading(false);

    // Локальный расчёт “выгорания” без внешнего AI
    const thisAvg = data.weekly?.thisWeekAverage;
    const lastAvg = data.weekly?.lastWeekAverage;
    if (typeof thisAvg === "number" && typeof lastAvg === "number" && lastAvg > 0) {
      const drop = ((lastAvg - thisAvg) / lastAvg) * 100;
      if (drop > 10 && weakestSubject && bestSubject) {
        const message =
          `Внимание, у ${data.studentName} риск потери мотивации по ${weakestSubject.subject.toLowerCase()}. ` +
          `На этой неделе средний балл упал примерно на ${drop.toFixed(1)}%. ` +
          `Рекомендуем похвалить его за успехи в ${bestSubject.subject.toLowerCase()}, чтобы вернуть уверенность.`;
        setWarning({ shouldWarn: true, message });
      } else {
        setWarning({ shouldWarn: false, message: "" });
      }
    } else {
      setWarning({ shouldWarn: false, message: "" });
    }
  };

  useEffect(() => {
    void loadSnapshot();
  }, []);

  const handleSend = () => {
    if (!text.trim()) return;
    const parentMsg: ParentChatMessage = {
      id: chat.length + 1,
      from: "parent",
      text: text.trim(),
      time: "Сейчас",
    };
    setChat((prev) => [...prev, parentMsg]);
    setText("");

    const historyPayload = [...chat, parentMsg].slice(-8).map((m) => ({
      from: m.from,
      text: m.text,
    }));

    const run = async () => {
      try {
        setChatLoading(true);
        const apiKey =
          (process.env as any)?.VITE_OPENAI_API_KEY || import.meta.env.VITE_OPENAI_API_KEY;
        if (!apiKey) {
          setChat((prev) => [
            ...prev,
            {
              id: prev.length + 1,
              from: "teacher",
              text: "AI-ключ не настроен, автоответ недоступен.",
              time: "AI",
            },
          ]);
          setChatLoading(false);
          return;
        }

        const prompt = `
Ты выступаешь от лица учителя, который отвечает родителю в чате.
У тебя есть краткая история чата (последние сообщения) в JSON:
${JSON.stringify(historyPayload, null, 2)}

Сгенерируй один короткий ответ вежливым, конструктивным школьным тоном.
Не повторяй полностью прошлые сообщения, не используй markdown, только чистый текст.
Язык: русский.
`;

        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4.1-mini",
            messages: [
              {
                role: "system",
                content:
                  "Ты школьный учитель, отвечающий родителям в чате. Пиши коротко, доброжелательно и по делу.",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 120,
          }),
        });
        if (!res.ok) throw new Error("bad status");
        const json = await res.json();
        const reply: string | undefined =
          json.choices?.[0]?.message?.content?.trim();
        if (reply) {
          setChat((prev) => [
            ...prev,
            {
              id: prev.length + 1,
              from: "teacher",
              text: reply,
              time: "AI",
            },
          ]);
        }
      } catch {
        setChat((prev) => [
          ...prev,
          {
            id: prev.length + 1,
            from: "teacher",
            text: "Не удалось получить ответ от AI (проверь ключ).",
            time: "AI",
          },
        ]);
      } finally {
        setChatLoading(false);
      }
    };
    void run();
  };

  return (
    <div className="page">
      <div className="container">
        <div className="brand" style={{ justifyContent: "flex-start" }}>
          <div className="brand__logo" aria-hidden="true">
            <img src="/school-logo.png" alt="Логотип школы" className="brand__logoImg" />
          </div>
          <div className="brand__title">Родитель · Дашборд</div>
        </div>

        <div style={{ marginBottom: 14, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn"
            style={{ width: "auto", paddingInline: 16 }}
            onClick={() => void loadSnapshot()}
            disabled={loading}
          >
            Обновить данные
          </button>
        </div>

        <div className="parentLayout">
          <section className="parentColumn">
            <h2 className="sectionTitle">Мой ребёнок</h2>
            <div className="card">
              <div className="childHeader">
                <div>
                  <div className="childName">{snapshot?.studentName ?? "—"}</div>
                  <div className="childClass">Класс {snapshot?.className ?? "—"}</div>
                </div>
                <div className="childLocation">{locationText || "—"}</div>
              </div>

              <div className="sectionSubTitle">Оценки за день</div>
              {loading ? (
                <div className="placeholderText">Загружаем данные…</div>
              ) : (
                <table className="table compact">
                  <thead>
                    <tr>
                      <th>Предмет</th>
                      <th>Оценка</th>
                      <th>Комментарий</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(snapshot?.subjects ?? []).map((s) => {
                      const grade = s.recentScores[s.recentScores.length - 1] ?? 0;
                      const comment = gradeComment(grade);
                      return (
                        <tr key={s.subject}>
                          <td>{s.subject}</td>
                          <td>{grade ? grade : "—"}</td>
                          <td>{comment}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <h2 className="sectionTitle">AI‑выжимка за неделю</h2>
            <div className="card aiCard">
              <div className="aiBadge">AI‑выжимка</div>
              <p className="aiText">{weeklyExtract || "Загрузка…"}</p>
            </div>

            {warningLoading && (
              <div className="card aiWarnBlock">
                <div className="aiBadge">AI‑Предупреждение</div>
                <div className="aiText">Анализируем динамику…</div>
              </div>
            )}

            {!warningLoading && warning?.shouldWarn && (
              <div className="card aiWarnBlock">
                <div className="aiBadge">AI‑Предупреждение</div>
                <div className="aiText">{warning.message}</div>
              </div>
            )}
          </section>

          <section className="parentColumn">
            <h2 className="sectionTitle">Чат с учителем</h2>
            <div className="card chatCard">
              <div className="chatMessages">
                {chat.map((m) => (
                  <div
                    key={m.id}
                    className={
                      m.from === "teacher"
                        ? "chatBubble chatBubbleTeacher"
                        : "chatBubble chatBubbleParent"
                    }
                  >
                    <div className="chatMeta">
                      {m.from === "teacher" ? "Учитель" : "Родитель"} · {m.time}
                    </div>
                    <div>{m.text}</div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="chatBubble chatBubbleTeacher">
                    <div className="chatMeta">Учитель (AI) · пишет…</div>
                    <div>...</div>
                  </div>
                )}
              </div>
              <div className="chatInputRow">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Написать учителю…"
                />
                <button type="button" className="btn" onClick={handleSend}>
                  Отправить
                </button>
              </div>
            </div>

            <h2 className="sectionTitle">Кэшбэк за успехи</h2>
            <div className="card">
              <div className="coinsRow">
                <div>
                  <div className="coinsLabel">Aqbobek Coins за неделю</div>
                  <div className="coinsValue">{coinsAccount}</div>
                </div>
                <div className="coinsHint">
                  Эти баллы начислены за оценки и активность. При падении успеваемости AI подскажет, что
                  усилить в первую очередь.
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

