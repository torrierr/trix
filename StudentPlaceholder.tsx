import React, { useEffect, useMemo, useState } from "react";
import { fetchBilimClassSnapshot, StudentBilimSnapshot } from "../../mock/bilimClass";
import { MyGoal } from "./MyGoal";

type PortfolioItem = {
  title: string;
  type: "олимпиада" | "сертификат" | "кружок";
  year: number;
};

type ShopItem = {
  id: number;
  name: string;
  price: number;
  description: string;
};

const mockPortfolio: PortfolioItem[] = [
  { title: "Золото на городской олимпиаде по математике", type: "олимпиада", year: 2025 },
  { title: "Сертификат Coursera: Python for Everybody", type: "сертификат", year: 2025 },
  { title: "Шахматный клуб, разряд КМС", type: "кружок", year: 2024 },
];

const mockShop: ShopItem[] = [
  {
    id: 1,
    name: "Мерч школы (худи)",
    price: 350,
    description: "Фиолетовый худи с логотипом Aqbobek.",
  },
  {
    id: 2,
    name: "Право на пересдачу без штрафа",
    price: 220,
    description: "Один раз можно пересдать работу без снижения балла.",
  },
  {
    id: 3,
    name: "VIP‑место на школьном мероприятии",
    price: 150,
    description: "Резерв первого ряда на концерт или спектакль.",
  },
];

export function StudentPlaceholder() {
  const [snapshot, setSnapshot] = useState<StudentBilimSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [coinsAccount, setCoinsAccount] = useState(0);
  const [aiText, setAiText] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [withdrawText, setWithdrawText] = useState("");
  const [withdrawStatus, setWithdrawStatus] = useState<string | null>(null);

  const computeCoinsFromSnapshot = (snap: StudentBilimSnapshot) => {
    const thisAvg =
      snap.weekly?.thisWeekAverage ??
      snap.subjects.reduce((a, s) => a + s.average, 0) / Math.max(1, snap.subjects.length);
    const attendanceRatio =
      snap.attendance?.totalDays ? snap.attendance.presentDays / snap.attendance.totalDays : 0.7;
    // Демоприближенная экономика:
    // 4.0 среднего балла => ~320 coins
    const baseCoins = Math.round(thisAvg * 80);
    const attendanceBonus = Math.round(attendanceRatio * 60);
    return Math.max(0, baseCoins + attendanceBonus);
  };

  const loadSnapshot = async () => {
    setLoading(true);
    const data = await fetchBilimClassSnapshot();
    setSnapshot(data);
    setCoinsAccount(computeCoinsFromSnapshot(data));
    setLoading(false);
    setAiText(null);
    setWithdrawText("");
    setWithdrawStatus(null);
  };

  useEffect(() => {
    void loadSnapshot();
  }, []);

  const aiTutorMessage = useMemo(() => {
    if (aiText) return aiText;
    if (!snapshot) return "";
    const weakest = [...snapshot.subjects].sort((a, b) => a.average - b.average)[0];
    const topic = weakest.upcomingAssessment ?? "следующий тематический СОЧ";
    return `С вероятностью 80% ты завалишь следующий СОЧ по ${weakest.subject.toLowerCase()} из-за пробелов в теме: «${topic}». Вот 3 видеолекции для подготовки: 
1) «${weakest.subject}: базовый разбор темы» 
2) «Типовые ошибки в заданиях по теме» 
3) «Разбор вариантов предыдущих СОЧ».`;
  }, [snapshot]);

  const totalAverage = useMemo(() => {
    if (!snapshot) return null;
    const sum = snapshot.subjects.reduce((acc, s) => acc + s.average, 0);
    return (sum / snapshot.subjects.length).toFixed(2);
  }, [snapshot]);

  useEffect(() => {
    const run = async () => {
      if (!snapshot) return;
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
              location: "StudentPlaceholder.tsx:aiTutor-no-key",
              message: "AI tutor: missing VITE_OPENAI_API_KEY",
              data: { hasApiKey: false },
              timestamp: Date.now(),
            }),
          }).catch(() => {});
          // #endregion agent log
          setAiLoading(false);
          return;
        }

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

        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4.1-mini",
            messages: [
              { role: "system", content: "Ты лаконичный школьный AI-тьютор." },
              { role: "user", content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 220,
          }),
        });
        if (!res.ok) throw new Error("bad status");
        const json = await res.json();
        const content: string | undefined =
          json.choices?.[0]?.message?.content?.trim();
        if (content) setAiText(content);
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
            location: "StudentPlaceholder.tsx:aiTutor-error",
            message: "AI tutor: OpenAI call failed",
            data: { hasSnapshot: !!snapshot },
            timestamp: Date.now(),
          }),
        }).catch(() => {});
        // #endregion agent log
        // оставляем локальный fallback из aiTutorMessage
      } finally {
        setAiLoading(false);
      }
    };
    run();
  }, [snapshot]);

  return (
    <div className="page">
      <div className="container">
        <div className="brand" style={{ justifyContent: "flex-start" }}>
          <div className="brand__logo" aria-hidden="true">
            <img src="/school-logo.png" alt="Логотип школы" className="brand__logoImg" />
          </div>
          <div className="brand__title">Ученик · Дашборд</div>
        </div>

        <div className="studentLayout">
          <section className="studentColumn">
            <h2 className="sectionTitle">Дашборд успеваемости (BilimClass Mock)</h2>
            <button
              type="button"
              className="btn"
              onClick={loadSnapshot}
              style={{ width: "auto", paddingInline: 16, marginBottom: 10 }}
            >
              Обновить данные BilimClass
            </button>
            {loading && <div className="card muted">Загружаем оценки из BilimClass…</div>}
            {!loading && snapshot && (
              <div className="card">
                <div className="studentHeader">
                  <div>
                    <div className="studentName">{snapshot.studentName}</div>
                    <div className="studentClass">Класс {snapshot.className}</div>
                  </div>
                  <div className="studentAvg">
                    Средний балл: <strong>{totalAverage}</strong>
                  </div>
                </div>
                <table className="table compact">
                  <thead>
                    <tr>
                      <th>Предмет</th>
                      <th>Последние оценки</th>
                      <th>Средний балл</th>
                      <th>Ближайшая работа</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.subjects.map((s) => (
                      <tr key={s.subject}>
                        <td>{s.subject}</td>
                        <td>{s.recentScores.join(", ")}</td>
                        <td>{s.average.toFixed(2)}</td>
                        <td>{s.upcomingAssessment ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <h2 className="sectionTitle">AI‑Тьютор и предиктивная аналитика</h2>
            <div className="card aiCard">
              <div className="aiBadge">AI‑выжимка</div>
              {aiLoading && <p className="aiText">Генерируем рекомендацию с помощью AI…</p>}
              {!aiLoading && <p className="aiText">{aiTutorMessage}</p>}
            </div>

            <h2 className="sectionTitle">Геймификация: Aqbobek Coins & Skill Tree</h2>
            <div className="card">
              <div className="coinsRow">
                <div>
                  <div className="coinsLabel">Aqbobek Coins за неделю</div>
                  <div className="coinsValue">{coinsAccount}</div>
                </div>
                <div className="coinsHint">
                  Коины начисляются за вовремя сданные задания и помощь одноклассникам (peer‑to‑peer tutoring).
                </div>
              </div>

              <div className="skillTree">
                <div>
                  <div className="skillTreeTitle">Skill Tree</div>
                  <ul>
                    <li>
                      Алгебра
                      <ul>
                        <li>Линейные уравнения ✓</li>
                        <li>Квадратные уравнения ✓</li>
                      </ul>
                    </li>
                    <li>
                      Геометрия
                      <ul>
                        <li>Треугольники ✓</li>
                        <li>Площади фигур ✓</li>
                        <li>Ветка «Архитектура» 🔓 (открыта после зачёта по геометрии)</li>
                      </ul>
                    </li>
                  </ul>
                </div>
                <div className="shop">
                  <div className="skillTreeTitle">Shop</div>
                  {mockShop.map((item) => (
                    <div key={item.id} className="shopItem">
                      <div>
                        <div className="shopName">{item.name}</div>
                        <div className="shopDesc">{item.description}</div>
                      </div>
                      <button className="btn shopBtn" type="button">
                        {item.price} Coins
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="card cashoutCard">
              <div className="cashoutHeader">
                <div>
                  <h3 className="goalTitle" style={{ margin: 0 }}>
                    Вывод Coins на карту
                  </h3>
                  <div className="sectionSubTitle" style={{ marginTop: 6, marginBottom: 0 }}>
                    Демонстрация: снимаем коины с баланса и отображаем статус.
                  </div>
                </div>
                <div className="cashoutBalance">
                  Баланс: <strong style={{ color: "var(--primary)" }}>{coinsAccount}</strong> coins
                </div>
              </div>

              <div className="goalInputRow" style={{ marginTop: 14 }}>
                <input
                  value={withdrawText}
                  onChange={(e) => setWithdrawText(e.target.value)}
                  placeholder="Сколько coins вывести? (например: 120)"
                />
                <button
                  type="button"
                  className="btn goalBtn"
                  style={{ width: "auto" }}
                  onClick={() => {
                    setWithdrawStatus(null);
                    const n = Number(withdrawText.replaceAll(/\s/g, ""));
                    if (!Number.isFinite(n) || n <= 0) {
                      setWithdrawStatus("Укажи корректную сумму coins.");
                      return;
                    }
                    if (n > coinsAccount) {
                      setWithdrawStatus("На балансе недостаточно coins.");
                      return;
                    }
                    setCoinsAccount((prev) => prev - n);
                    setWithdrawStatus(`Готово: выведено ${n} coins (демо).`);
                    setWithdrawText("");
                  }}
                >
                  Вывести на карту
                </button>
              </div>

              {withdrawStatus && <div className="goalPlan" style={{ marginTop: 10 }}>{withdrawStatus}</div>}
            </div>

            {snapshot && <MyGoal snapshot={snapshot} coinsAccount={coinsAccount} />}
          </section>

          <section className="studentColumn">
            <h2 className="sectionTitle">Цифровое портфолио</h2>
            <div className="card">
              <div className="portfolioGrid">
                {mockPortfolio.map((item, idx) => (
                  <div key={idx} className="portfolioItem">
                    <div className="portfolioTag">{item.type}</div>
                    <div className="portfolioTitle">{item.title}</div>
                    <div className="portfolioYear">{item.year} год</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

