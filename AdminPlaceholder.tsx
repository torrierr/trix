import React, { useEffect, useMemo, useState } from "react";

type RadarItem = {
  label: string;
  score: number;
};

type ScheduleSlot = {
  id: number;
  time: string;
  className: string;
  subject: string;
  teacher: string;
  room: string;
  status: "normal" | "replacement" | "selfstudy";
};

type Notice = {
  id: number;
  audience: string;
  text: string;
};

const initialSchedule: ScheduleSlot[] = [
  {
    id: 1,
    time: "08:00–08:45",
    className: "10А",
    subject: "Физика",
    teacher: "Учитель X",
    room: "302",
    status: "normal",
  },
  {
    id: 2,
    time: "08:00–08:45",
    className: "10Б",
    subject: "Физика",
    teacher: "Учитель Y",
    room: "304",
    status: "normal",
  },
  {
    id: 3,
    time: "09:00–09:45",
    className: "10А (группы)",
    subject: "Профильная математика / Информатика",
    teacher: "Учитель Z / Учитель W",
    room: "Лента кабинетов",
    status: "normal",
  },
];

const initialNotices: Notice[] = [
  {
    id: 1,
    audience: "Вся школа",
    text: "В пятницу — День науки, сокращённые уроки.",
  },
];

export function AdminPlaceholder() {
  const [schedule, setSchedule] = useState<ScheduleSlot[]>(initialSchedule);
  const [notices, setNotices] = useState<Notice[]>(initialNotices);
  const [audience, setAudience] = useState("10‑е классы");
  const [noticeText, setNoticeText] = useState("");
  const [kioskIndex, setKioskIndex] = useState(0);

  const radar: RadarItem[] = useMemo(
    () => [
      { label: "10‑е классы · Математика", score: 4.1 },
      { label: "10‑е классы · Физика", score: 3.4 },
      { label: "10‑е классы · История", score: 3.6 },
      { label: "9‑е классы · Химия", score: 4.3 },
    ],
    [],
  );

  const handleTeacherSick = () => {
    setSchedule((prev) =>
      prev.map((slot) => {
        if (slot.teacher === "Учитель X" && slot.status === "normal") {
          return {
            ...slot,
            teacher: "Самоподготовка в библиотеке",
            room: "Библиотека",
            status: "selfstudy",
          };
        }
        return slot;
      }),
    );
    setNotices((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        audience: "10А",
        text: "Учитель X на больничном. Урок физики заменён на самоподготовку в библиотеке, задание придёт через AI‑тьютора.",
      },
    ]);
  };

  const handleAddNotice = () => {
    if (!noticeText.trim()) return;
    setNotices((prev) => [
      ...prev,
      {
        id: prev.length + 1,
        audience,
        text: noticeText.trim(),
      },
    ]);
    setNoticeText("");
  };

  const kioskItems = useMemo(
    () => [
      "Топ‑ученик дня: Айдана Н. (10А) — 5 по алгебре и химии",
      "Замена: урок физики в 10А — самоподготовка в библиотеке",
      "Анонс: олимпиада по математике в субботу, 10:00",
      "Напоминание: срок сдачи проектов по истории — до пятницы",
    ],
    [],
  );

  useEffect(() => {
    const id = setInterval(() => {
      setKioskIndex((idx) => (idx + 1) % kioskItems.length);
    }, 4000);
    return () => clearInterval(id);
  }, [kioskItems.length]);

  return (
    <div className="page">
      <div className="container">
        <div className="brand" style={{ justifyContent: "flex-start" }}>
          <div className="brand__logo" aria-hidden="true">
            <img src="/school-logo.png" alt="Логотип школы" className="brand__logoImg" />
          </div>
          <div className="brand__title">Администрация · Панель</div>
        </div>

        <div className="adminLayout">
          <section className="adminColumn">
            <h2 className="sectionTitle">Глобальный радар качества образования</h2>
            <div className="card radarGrid">
              {radar.map((r, idx) => (
                <div key={idx} className="radarItem">
                  <div className="radarLabel">{r.label}</div>
                  <div className="radarScore">
                    {r.score.toFixed(1)} / 5
                    <div className="radarBar">
                      <div
                        className="radarBarFill"
                        style={{ width: `${(r.score / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <h2 className="sectionTitle">Автопилот расписания (Conflict Resolver)</h2>
            <div className="card">
              <div className="sectionSubTitle">
                Если учитель заболел, система перестраивает сетку: ищет замену или включает самоподготовку.
              </div>
              <button
                type="button"
                className="btn"
                onClick={handleTeacherSick}
                style={{ width: "auto", paddingInline: 18, marginBottom: 12 }}
              >
                Учитель X на больничном
              </button>

              <table className="table compact">
                <thead>
                  <tr>
                    <th>Время</th>
                    <th>Класс</th>
                    <th>Предмет</th>
                    <th>Учитель / режим</th>
                    <th>Кабинет</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.map((slot) => (
                    <tr key={slot.id}>
                      <td>{slot.time}</td>
                      <td>{slot.className}</td>
                      <td>{slot.subject}</td>
                      <td>
                        {slot.status === "selfstudy"
                          ? "Самоподготовка в библиотеке (задание через AI‑тьютора)"
                          : slot.teacher}
                      </td>
                      <td>{slot.room}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="sectionSubTitle" style={{ marginTop: 10 }}>
                Hardcore: Smart Schedule учитывает занятость учителей, кабинеты и ленты (параллельные уроки по
                группам) и генерирует расписание без overlap‑конфликтов.
              </div>
            </div>
          </section>

          <section className="adminColumn">
            <h2 className="sectionTitle">Центр уведомлений</h2>
            <div className="card">
              <div className="noticeForm">
                <select value={audience} onChange={(e) => setAudience(e.target.value)}>
                  <option value="Вся школа">Вся школа</option>
                  <option value="10‑е классы">10‑е классы</option>
                  <option value="10А">10А</option>
                  <option value="10Б">10Б</option>
                </select>
                <textarea
                  value={noticeText}
                  onChange={(e) => setNoticeText(e.target.value)}
                  placeholder="Текст объявления..."
                  rows={2}
                />
                <button type="button" className="btn" onClick={handleAddNotice}>
                  Опубликовать в ленту
                </button>
              </div>
              <div className="noticeList">
                {notices.map((n) => (
                  <div key={n.id} className="noticeItem">
                    <div className="noticeAudience">{n.audience}</div>
                    <div className="noticeText">{n.text}</div>
                  </div>
                ))}
              </div>
            </div>

            <h2 className="sectionTitle">Kiosk Mode · Интерактивная стенгазета</h2>
            <div className="card kioskCard">
              <div className="kioskLine">{kioskItems[kioskIndex]}</div>
              <div className="kioskHint">
                Автоскролл, крупная типографика, без мыши/клавиатуры. Для панелей в коридорах.
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

