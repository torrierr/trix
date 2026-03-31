import express from "express";
import cors from "cors";
import OpenAI from "openai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const port = process.env.AI_SERVER_PORT || 4000;

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY,
});

function ensureApiKey(req, res) {
  if (!(process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY)) {
    res.status(500).json({ error: "OPENAI_API_KEY is not set on the server." });
    return false;
  }
  return true;
}

app.post("/api/ai/student-tutor", async (req, res) => {
  if (!ensureApiKey(req, res)) return;

  try {
    const { snapshot } = req.body;

    const prompt = `
Ты — умный школьный AI-тьютор для ученика.
У тебя есть список предметов с оценками и ближайшими работами в формате JSON:
${JSON.stringify(snapshot, null, 2)}

Твоя задача — проанализировать массив оценок и построить "граф знаний" в тексте:
- найди самый рискованный предмет и тему;
- сформулируй фразу строго в стиле:
"С вероятностью 80% ты завалишь следующий СОЧ по <предмету> из-за пробелов в теме <X>. Вот 3 видеолекции для подготовки: <кратко перечисли три видео>."
Пиши по-русски, коротко и понятно для подростка.
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        { role: "system", content: "Ты лаконичный школьный AI-тьютор." },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 220,
    });

    const content = completion.choices[0]?.message?.content?.trim() || "";
    res.json({ message: content });
  } catch (err) {
    console.error("student-tutor error", err);
    res.status(500).json({ error: "AI tutor error" });
  }
});

app.post("/api/ai/teacher-report", async (req, res) => {
  if (!ensureApiKey(req, res)) return;

  try {
    const { students } = req.body;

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

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        { role: "system", content: "Ты генерируешь лаконичные отчёты для школьных учителей." },
        { role: "user", content: prompt },
      ],
      temperature: 0.6,
      max_tokens: 260,
    });

    const content = completion.choices[0]?.message?.content?.trim() || "";
    res.json({ report: content });
  } catch (err) {
    console.error("teacher-report error", err);
    res.status(500).json({ error: "AI report error" });
  }
});

app.post("/api/ai/chat-reply", async (req, res) => {
  if (!ensureApiKey(req, res)) return;

  try {
    const { role, history } = req.body;

    const who =
      role === "parent"
        ? "Ты выступаешь от лица учителя, который отвечает родителю."
        : "Ты выступаешь от лица учителя, который пишет родителям.";

    const prompt = `
${who}
У тебя есть краткая история чата (последние сообщения) в JSON:
${JSON.stringify(history, null, 2)}

Сгенерируй один короткий ответ вежливым, конструктивным школьным тоном.
Не повторяй полностью прошлые сообщения, не используй markdown, только чистый текст.
Язык: русский.
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        {
          role: "system",
          content:
            "Ты школьный педагог, отвечающий в чате с родителями. Пиши коротко, доброжелательно и по делу.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.7,
      max_tokens: 120,
    });

    const content = completion.choices[0]?.message?.content?.trim() || "";
    res.json({ reply: content });
  } catch (err) {
    console.error("chat-reply error", err);
    res.status(500).json({ error: "AI chat error" });
  }
});

app.post("/api/ai/student-goal", async (req, res) => {
  if (!ensureApiKey(req, res)) return;

  try {
    const { snapshot, goalText, coinsRequired, remainingCoins } = req.body || {};

    const safeSnapshot = snapshot ?? {};
    const subjects = Array.isArray(safeSnapshot.subjects) ? safeSnapshot.subjects : [];
    const weakest = [...subjects].sort((a, b) => (a?.average ?? 0) - (b?.average ?? 0))[0];
    const subjectName = weakest?.subject ?? "физике";

    const prompt = `
Ты — школьный AI-ассистент по целям (игровая экономика).

Входные данные:
- Текущие оценки ученика (BilimClass mock): ${JSON.stringify(safeSnapshot, null, 2)}
- Что хочет ученик: ${goalText || "не указано"}
- Нужно монет (coins) до цели: ${coinsRequired}
- Осталось заработать coins: ${remainingCoins}

Твоя задача:
1) Рассчитай и сформулируй конкретный план на русском.
2) Обязательно упомяни:
   - предмет, где нужно усилиться (например, «по физике»),
   - сколько примерно ещё нужно поставить «5» (например, «ещё десять „5“»),
   - и сколько дней не опаздывать (например, «и не опаздывать 5 дней»),
   - чтобы заработать нужный кэшбэк.
3) Сделай один короткий абзац без списков, без markdown.

Подсказка (как считать в демо):
- 1 «5» по выбранному предмету = 10 coins
- 1 день без опозданий = 5 coins

Если remainingCoins <= 0, скажи что цель уже достижима/близка.
`;

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        { role: "system", content: "Ты отвечаешь кратко и по делу школьнику." },
        { role: "user", content: prompt },
      ],
      temperature: 0.6,
      max_tokens: 180,
    });

    const content = completion.choices[0]?.message?.content?.trim() || "";
    res.json({ plan: content });
  } catch (err) {
    console.error("student-goal error", err);
    res.status(500).json({ error: "student-goal error" });
  }
});

app.post("/api/ai/burnout-warning", async (req, res) => {
  try {
    const { snapshot } = req.body || {};
    const weekly = snapshot?.weekly;
    const subjects = Array.isArray(snapshot?.subjects) ? snapshot.subjects : [];

    const thisWeekAvg = weekly?.thisWeekAverage;
    const lastWeekAvg = weekly?.lastWeekAverage;

    if (typeof thisWeekAvg !== "number" || typeof lastWeekAvg !== "number" || lastWeekAvg <= 0) {
      res.json({ shouldWarn: false, message: "" });
      return;
    }

    const dropPercent = ((lastWeekAvg - thisWeekAvg) / lastWeekAvg) * 100;

    // Find the subject with the biggest drop
    const subjectDrops = subjects
      .map((s) => {
        const last = s?.lastWeekAverage;
        const curr = s?.average;
        if (typeof last !== "number" || typeof curr !== "number") return null;
        return { subject: s.subject, drop: last - curr };
      })
      .filter(Boolean);

    const worst = subjectDrops.sort((a, b) => (b?.drop ?? 0) - (a?.drop ?? 0))[0];
    const worstSubject = worst?.subject ?? subjects[0]?.subject ?? "алгебре";

    const best = [...subjects].sort((a, b) => (b?.average ?? 0) - (a?.average ?? 0))[0];
    const bestSubject = best?.subject ?? worstSubject;

    const childName = snapshot?.studentName ?? "ученику";

    if (dropPercent > 10) {
      const message =
        `AI‑Предупреждение: Внимание, у ${childName} риск потери мотивации по ${worstSubject}. ` +
        `На этой неделе средний балл упал примерно на ${dropPercent.toFixed(1)}%. ` +
        `Рекомендуем похвалить за успехи в ${bestSubject} и дать короткий план на 7 дней: ` +
        `20 минут повторения слабых тем, затем 10 минут практики по типовым заданиям.`;
      res.json({ shouldWarn: true, message, worstSubject, dropPercent });
      return;
    }

    res.json({ shouldWarn: false, message: "" });
  } catch (err) {
    console.error("burnout-warning error", err);
    res.status(500).json({ error: "burnout-warning error" });
  }
});

app.listen(port, () => {
  console.log(`AI server listening on http://localhost:${port}`);
});

