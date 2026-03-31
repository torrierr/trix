import React, { useMemo, useState } from "react";

type StudentRow = {
  id: number;
  name: string;
  prevAverage: number;
  currentAverage: number;
};

type ChatMessage = {
  id: number;
  from: "teacher" | "parent";
  text: string;
  time: string;
};

const mockStudents: StudentRow[] = [
  { id: 1, name: "Айдана Н.", prevAverage: 4.3, currentAverage: 4.1 },
  { id: 2, name: "Медет С.", prevAverage: 3.9, currentAverage: 3.2 },
  { id: 3, name: "Аяжан Б.", prevAverage: 4.8, currentAverage: 4.9 },
  { id: 4, name: "Расул Т.", prevAverage: 3.6, currentAverage: 2.9 },
  { id: 5, name: "Диана К.", prevAverage: 4.0, currentAverage: 3.6 },
];

const initialChat: ChatMessage[] = [
  {
    id: 1,
    from: "teacher",
    text: "Добрый день! Расул стал чаще отвлекаться на уроке, обсудим режим дня?",
    time: "Пн 10:15",
  },
  {
    id: 2,
    from: "parent",
    text: "Спасибо за сигнал, вечером поговорим с ним.",
    time: "Пн 11:02",
  },
  {
    id: 3,
    from: "teacher",
    text: "У Айданы отличная динамика по химии — можно подумать о олимпиадной группе.",
    time: "Вт 09:05",
  },
];

export function TeacherPlaceholder() {
  const [students, setStudents] = useState<StudentRow[]>(mockStudents);
  const [report, setReport] = useState<string | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [chat, setChat] = useState<ChatMessage[]>(initialChat);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  const withRisk = useMemo(
    () => students.filter((s) => s.currentAverage < 3.5),
    [students],
  );

  const randomizeStudents = () => {
    setStudents((prev) =>
      prev.map((s) => {
        const delta = (Math.random() * 1.2 - 0.6);
        const nextCurrent = Math.min(5, Math.max(1.5, s.currentAverage + delta));
        return {
          ...s,
          prevAverage: s.currentAverage,
          currentAverage: Number(nextCurrent.toFixed(2)),
        };
      }),
    );
  };

  const generateReport = () => {
    const risky = withRisk.map((s) => s.name).join(", ");
    const fallback =
      "Класс 10А показал рост в химии, но просел в истории и физике. " +
      "Особое внимание требуется ученикам: " +
      (risky || "—") +
      ". Рекомендуется усилить работу с родителями и дать дополнительные материалы по темам «XX век» и «Механика».";

    const run = async () => {
      try {
        setReportLoading(true);
        setReport(null);
        const apiKey =
          (process.env as any)?.VITE_OPENAI_API_KEY || import.meta.env.VITE_OPENAI_API_KEY;
        if (!apiKey) {
          setReport(fallback);
          setReportLoading(false);
          return;
        }

        const prompt = `
Ты — AI-помощник классного руководителя.
Дан список учеников со средним баллом за прошлый и текущий период в JSON:
${JSON.stringify(students, null, 2)}

Сформируй короткий недельный отчёт для классного руководителя 10А:
- в первой строке ОБЯЗАТЕЛЬНО используй фразу:
"Класс 10А показал рост в химии, но просел в истории..."
- дальше в 1–2 абзацах опиши динамику по предметам и список учеников группы риска.
Стиль: официальный, но понятный. Язык: русский.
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
                content: "Ты генерируешь лаконичные отчёты для школьных учителей.",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.6,
            max_tokens: 260,
          }),
        });
        if (!res.ok) throw new Error("bad status");
        const json = await res.json();
        const content: string | undefined =
          json.choices?.[0]?.message?.content?.trim();
        setReport(content || fallback);
      } catch {
        setReport(fallback);
      } finally {
        setReportLoading(false);
      }
    };
    void run();
  };

  const handleSendMessage = () => {
    if (!chatInput.trim()) return;
    const msg: ChatMessage = {
      id: chat.length + 1,
      from: "teacher",
      text: chatInput.trim(),
      time: "Сейчас",
    };
    setChat((prev) => [...prev, msg]);
    setChatInput("");
    const historyPayload = [...chat, msg].slice(-8).map((m) => ({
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
              from: "parent",
              text: "AI-ключ не настроен, автоответ недоступен.",
              time: "AI",
            },
          ]);
          // #region agent log
          fetch("http://127.0.0.1:7806/ingest/5c5106b7-eea4-4a03-9b3b-9837ca2ef1fb", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Debug-Session-Id": "dfd3c0",
            },
            body: JSON.stringify({
              sessionId: "dfd3c0",
              runId: "pre-fix",
              hypothesisId: "H2",
              location: "TeacherPlaceholder.tsx:chat-no-key",
              message: "Teacher chat: missing VITE_OPENAI_API_KEY",
              data: { hasApiKey: false, historyLen: historyPayload.length },
              timestamp: Date.now(),
            }),
          }).catch(() => {});
          // #endregion agent log
          setChatLoading(false);
          return;
        }

        const prompt = `
Ты выступаешь от лица родителя, который отвечает учителю в чате.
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
                  "Ты школьный педагог/родитель, отвечающий в чате. Пиши коротко, доброжелательно и по делу.",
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
              from: "parent",
              text: reply,
              time: "AI",
            },
          ]);
        }
      } catch {
        // #region agent log
        fetch("http://127.0.0.1:7806/ingest/5c5106b7-eea4-4a03-9b3b-9837ca2ef1fb", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Debug-Session-Id": "dfd3c0",
          },
          body: JSON.stringify({
            sessionId: "dfd3c0",
            runId: "pre-fix",
            hypothesisId: "H1",
            location: "TeacherPlaceholder.tsx:chat-openai-error",
            message: "Teacher chat: OpenAI call failed",
            data: { historyLen: historyPayload.length },
            timestamp: Date.now(),
          }),
        }).catch(() => {});
        // #endregion agent log
        setChat((prev) => [
          ...prev,
          {
            id: prev.length + 1,
            from: "parent",
            text: "Не удалось получить ответ от AI (проверь ключ/сервер).",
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
          <div className="brand__title">Учитель · Дашборд</div>
        </div>

        <div className="teacherLayout">
          <section className="teacherColumn">
            <h2 className="sectionTitle">Early Warning System</h2>
            <div className="card">
              <div className="sectionSubTitle">
                Ученики с падением среднего балла ниже 3.5 подсвечены пульсирующим красным.
              </div>
              <button
                type="button"
                className="btn"
                onClick={randomizeStudents}
                style={{ width: "auto", paddingInline: 16, marginBottom: 10 }}
              >
                Обновить успеваемость
              </button>
              <table className="table">
                <thead>
                  <tr>
                    <th>Ученик</th>
                    <th>Средний балл (прошлый период)</th>
                    <th>Средний балл (текущий период)</th>
                    <th>Дельта</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => {
                    const delta = s.currentAverage - s.prevAverage;
                    const isRisk = s.currentAverage < 3.5;
                    return (
                      <tr
                        key={s.id}
                        className={isRisk ? "riskRow pulse" : undefined}
                      >
                        <td>{s.name}</td>
                        <td>{s.prevAverage.toFixed(2)}</td>
                        <td>{s.currentAverage.toFixed(2)}</td>
                        <td style={{ color: delta < 0 ? "#b91c1c" : "#15803d" }}>
                          {delta > 0 ? "+" : ""}
                          {delta.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <h2 className="sectionTitle">AI‑отчёт об успеваемости</h2>
            <div className="card">
              <button
                type="button"
                className="btn"
                onClick={generateReport}
                style={{ width: "auto", paddingInline: 18 }}
              >
                Сгенерировать AI‑отчёт за неделю
              </button>

              {reportLoading && (
                <div className="aiReport">Генерируем AI‑отчёт за неделю…</div>
              )}

              {report && !reportLoading && (
                <div className="aiReport">
                  {report}
                </div>
              )}
            </div>
          </section>

          <section className="teacherColumn">
            <h2 className="sectionTitle">Мини‑чат для связи с родителями</h2>
            <div className="card chatCard">
              <div className="chatMessages">
                {chat.map((m) => (
                  <div
                    key={m.id}
                    className={
                      m.from === "teacher" ? "chatBubble chatBubbleTeacher" : "chatBubble chatBubbleParent"
                    }
                  >
                    <div className="chatMeta">
                      {m.from === "teacher" ? "Учитель" : "Родитель"} · {m.time}
                    </div>
                    <div>{m.text}</div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="chatBubble chatBubbleParent">
                    <div className="chatMeta">AI · пишет…</div>
                    <div>...</div>
                  </div>
                )}
              </div>
              <div className="chatInputRow">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Написать родителям…"
                />
                <button type="button" className="btn" onClick={handleSendMessage}>
                  Отправить
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

