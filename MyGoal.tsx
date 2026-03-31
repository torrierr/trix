import React, { useEffect, useMemo, useState } from "react";
import type { StudentBilimSnapshot } from "../../mock/bilimClass";

const KZT_PER_COIN = 1000;

function parseFirstNumber(text: string): number | null {
  const m = text.replaceAll(",", ".").match(/(\d[\d\s.]*)/);
  if (!m) return null;
  const cleaned = m[1].replaceAll(/\s/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function MyGoal(props: {
  snapshot: StudentBilimSnapshot;
  coinsAccount: number;
}) {
  const { snapshot, coinsAccount } = props;

  const [goalText, setGoalText] = useState("Хочу кроссовки за 50 000 тенге");
  const [aiPlan, setAiPlan] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedMoney = useMemo(() => parseFirstNumber(goalText), [goalText]);
  const desiredCoins = useMemo(() => {
    if (!parsedMoney) return 0;
    return Math.ceil(parsedMoney / KZT_PER_COIN);
  }, [parsedMoney]);

  const remainingCoins = useMemo(() => {
    return Math.max(0, desiredCoins - coinsAccount);
  }, [desiredCoins, coinsAccount]);

  const progressPercent = useMemo(() => {
    if (!desiredCoins) return 0;
    return Math.max(0, Math.min(100, (coinsAccount / desiredCoins) * 100));
  }, [desiredCoins, coinsAccount]);

  const fallbackPlan = useMemo(() => {
    if (!snapshot.subjects.length) return "";
    const worst = [...snapshot.subjects].sort((a, b) => a.average - b.average)[0];
    const subject = worst?.subject ?? "физике";

    const estimated5 = remainingCoins > 0 ? Math.ceil(remainingCoins / 10) : 0;
    const estimatedDays = remainingCoins > 0 ? Math.ceil(remainingCoins / 20) : 0;

    if (remainingCoins <= 0) {
      return "Цель практически достижима: оставь темп и добей пару «5» по слабой теме.";
    }

    return `Тебе нужно получить ещё ${estimated5} «5» по ${subject.toLowerCase()} и не опаздывать ${estimatedDays} дней, чтобы заработать нужный кэшбэк.`;
  }, [remainingCoins, snapshot.subjects]);

  useEffect(() => {
    setAiPlan(null);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot, coinsAccount]);

  const handleCalculate = async () => {
    setError(null);
    setAiPlan(null);

    if (!parsedMoney || desiredCoins <= 0) {
      setError("Укажи сумму цели (например: «за 50 000 тенге»).");
      return;
    }

    const run = async () => {
      try {
        setAiLoading(true);
        const apiKey =
          (process.env as any)?.VITE_OPENAI_API_KEY || import.meta.env.VITE_OPENAI_API_KEY;
        if (!apiKey) {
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
              location: "MyGoal.tsx:no-key",
              message: "MyGoal: missing VITE_OPENAI_API_KEY",
              data: { hasApiKey: false, desiredCoins, remainingCoins },
              timestamp: Date.now(),
            }),
          }).catch(() => {});
          // #endregion agent log
          setAiPlan(fallbackPlan);
          setAiLoading(false);
          return;
        }

        const safeSnapshot = snapshot ?? {};
        const prompt = `
Ты — школьный AI-ассистент по целям (игровая экономика).

Входные данные:
- Текущие оценки ученика (BilimClass mock): ${JSON.stringify(safeSnapshot, null, 2)}
- Что хочет ученик: ${goalText}
- Нужно монет (coins) до цели: ${desiredCoins}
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
                content: "Ты отвечаешь кратко и по делу школьнику.",
              },
              { role: "user", content: prompt },
            ],
            temperature: 0.6,
            max_tokens: 180,
          }),
        });
        if (!res.ok) throw new Error("bad status");
        const json = await res.json();
        const content: string | undefined =
          json.choices?.[0]?.message?.content?.trim();
        setAiPlan(content || fallbackPlan);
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
            hypothesisId: "H3",
            location: "MyGoal.tsx:openai-error",
            message: "MyGoal: OpenAI call failed",
            data: { desiredCoins, remainingCoins },
            timestamp: Date.now(),
          }),
        }).catch(() => {});
        // #endregion agent log
        setAiPlan(fallbackPlan);
      } finally {
        setAiLoading(false);
      }
    };

    void run();
  };

  return (
    <div className="card goalCard">
      <div className="goalHeader">
        <div>
          <div className="sectionSubTitle" style={{ marginBottom: 6 }}>
            В чем гениальность
          </div>
          <h3 className="goalTitle">Моя цель</h3>
        </div>
      </div>

      <div className="goalInputRow">
        <input
          value={goalText}
          onChange={(e) => setGoalText(e.target.value)}
          placeholder="Например: Хочу кроссовки за 50 000 тенге"
        />
        <button type="button" className="btn goalBtn" onClick={handleCalculate}>
          Рассчитать цель и план
        </button>
      </div>

      <div className="goalProgressMeta">
        <div>Прогресс: {Math.round(progressPercent)}%</div>
        <div>
          Coins: {coinsAccount} / {desiredCoins} (осталось: {remainingCoins})
        </div>
      </div>

      <div className="progressOuter" aria-label="Прогресс к цели">
        <div className="progressFill" style={{ width: `${progressPercent}%` }} />
      </div>

      {error && <div className="goalError">{error}</div>}

      <div className="goalPlan">
        {aiLoading ? "ИИ рассчитывает маршрут к цели…" : aiPlan ?? "Нажми кнопку, чтобы получить план."}
      </div>
    </div>
  );
}

