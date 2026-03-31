import React from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  Landmark,
  School,
  UserRound,
} from "lucide-react";

type Role = "student" | "teacher" | "parent" | "admin";

const roleCards: Array<{
  role: Role;
  title: string;
  description: string;
  icon: React.ReactNode;
  cta: string;
}> = [
  {
    role: "student",
    title: "Ученик",
    icon: <GraduationCap size={22} />,
    description:
      "Дашборд успеваемости с интеграцией API BilimClass (или Mock-сервер) и показом оценок. AI-тьютор: вероятностная предиктивная аналитика и подсказки, что готовить. Цифровое портфолио достижений и геймификация: Coins & Skill Tree.",
    cta: "Продолжить как ученик",
  },
  {
    role: "teacher",
    title: "Учитель",
    icon: <School size={22} />,
    description:
      "Early Warning System: подсветка учеников с аномальным падением среднего балла. Генерация AI-отчётов об успеваемости класса за 1 клик. Мини-чат для связи с родителями и поддержка прогресса.",
    cta: "Продолжить как учитель",
  },
  {
    role: "parent",
    title: "Родитель",
    icon: <UserRound size={22} />,
    description:
      "Режим наблюдателя: оценки ребёнка за день, текущая локация (кабинет) и AI-выжимка за неделю. Чат с учителем и блок кэшбэка Aqbobek Coins за успехи.",
    cta: "Продолжить как родитель",
  },
  {
    role: "admin",
    title: "Администрация",
    icon: <Landmark size={22} />,
    description:
      "Глобальный радар по качеству образования и центр уведомлений с таргетингом. Автопилот расписаний с conflict resolver: при событиях (болезнь учителя, ремонты, олимпиады) алгоритм перестраивает сетку и отправляет уведомления. Kiosk Mode для интерактивной стенгазеты.",
    cta: "Продолжить как администрация",
  },
];

export function RoleSelectionPage() {
  const navigate = useNavigate();

  return (
    <div className="page">
      <div className="container">
        <div className="brand" aria-label="Aqbobek Pulse">
          <div className="brand__logo" aria-hidden="true">
            <img src="/school-logo.svg" alt="Логотип школы" className="brand__logoImg" />
          </div>
          <div className="brand__title">Aqbobek Pulse</div>
        </div>

        <div className="roleGrid">
          {roleCards.map((c) => (
            <div
              key={c.role}
              className="roleCard"
            >
              <div className="roleCard__top">
                <div className="roleCard__iconWrap" aria-hidden="true">
                  <div className="roleCard__icon">{c.icon}</div>
                </div>
              </div>

              <h3 className="roleCard__title">{c.title}</h3>
              <p className="roleCard__desc">{c.description}</p>

              <div className="roleCard__actions">
                <button
                  className="btn"
                  type="button"
                  onClick={() => navigate(`/${c.role}`)}
                >
                  {c.cta}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="hint">
          MVP: выберите роль, чтобы перейти к демо-странице её функций.
        </div>
      </div>
    </div>
  );
}

