export type SubjectGrade = {
  subject: string;
  recentScores: number[];
  average: number;
  upcomingAssessment?: string;
  lastWeekAverage: number;
  twoWeeksAgoAverage: number;
};

export type StudentBilimSnapshot = {
  studentName: string;
  className: string;
  subjects: SubjectGrade[];
  weekly: {
    thisWeekAverage: number;
    lastWeekAverage: number;
    twoWeeksAgoAverage: number;
  };
  attendance: {
    presentDays: number;
    totalDays: number;
  };
};

// Mock BilimClass API
export async function fetchBilimClassSnapshot(): Promise<StudentBilimSnapshot> {
  // Имитируем сетевой запрос
  await new Promise((r) => setTimeout(r, 400));

  const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

  const randInt = (min: number, max: number) =>
    Math.floor(Math.random() * (max - min + 1)) + min;

  const randScoreFromAverage = (avg: number) => {
    // Оценки в диапазоне 2..5, чтобы таблица выглядела реалистично
    const raw = avg + (Math.random() * 1.2 - 0.6);
    return clamp(Math.round(raw), 2, 5);
  };

  const genRecentScores = (targetAvg: number) => {
    const scores = [
      randScoreFromAverage(targetAvg),
      randScoreFromAverage(targetAvg),
      randScoreFromAverage(targetAvg),
      randScoreFromAverage(targetAvg),
    ];
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    return { scores, avg };
  };

  // Параметр для демо: в ~55% случаев будет падение > 10%
  const dropOrRise = Math.random() < 0.55 ? 0.12 + Math.random() * 0.18 : -(0.02 + Math.random() * 0.12);
  // dropOrRise = (last - this)/last  (если >0, то это именно падение)

  const makeSubject = (
    subject: string,
    baseLastAvg: number,
    upcoming: string,
  ): SubjectGrade => {
    const lastWeekAverage = baseLastAvg + (Math.random() * 0.3 - 0.15);
    const thisWeekAverage = lastWeekAverage * (1 - dropOrRise) + (Math.random() * 0.25 - 0.12);
    const twoWeeksAgoAverage = lastWeekAverage * (1 + (Math.random() * 0.18 - 0.08));

    const { scores, avg } = genRecentScores(thisWeekAverage);

    return {
      subject,
      recentScores: scores,
      average: avg,
      upcomingAssessment: upcoming,
      lastWeekAverage,
      twoWeeksAgoAverage,
    };
  };

  const subjects: SubjectGrade[] = [
    makeSubject("Алгебра", 4.4, "Контрольная по квадратным уравнениям"),
    makeSubject("Физика", 3.1, "СОЧ по теме «Механика»"),
    makeSubject("История", 3.4, "Тематический опрос по XX веку"),
    makeSubject("Химия", 4.2, "Лабораторная по кислотам и щелочам"),
  ];

  const thisWeekAverage = subjects.reduce((a, s) => a + s.average, 0) / subjects.length;
  const lastWeekAverage = subjects.reduce((a, s) => a + s.lastWeekAverage, 0) / subjects.length;
  const twoWeeksAgoAverage = subjects.reduce((a, s) => a + s.twoWeeksAgoAverage, 0) / subjects.length;

  const totalDays = 5;
  const attendanceBase = dropOrRise > 0 ? 0.55 : 0.75;
  const presentDays = clamp(
    Math.round(totalDays * (attendanceBase + (Math.random() * 0.2 - 0.1))),
    0,
    totalDays,
  );

  return {
    studentName: "Адиль Султанбеков",
    className: "10А",
    subjects,
    weekly: {
      thisWeekAverage,
      lastWeekAverage,
      twoWeeksAgoAverage,
    },
    attendance: {
      presentDays,
      totalDays,
    },
  };
}

