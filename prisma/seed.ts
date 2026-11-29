import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const db = new PrismaClient({ adapter });

async function main() {
  console.log("🌱 Starting seed...");

  const teacherEmail = process.env.INITIAL_TEACHER_EMAIL ?? "ludanovliza@gmail.com";
  const teacherPassword = process.env.INITIAL_TEACHER_PASSWORD ?? "AlefStudio2024!";

  // Create teacher
  const existingTeacher = await db.user.findUnique({ where: { email: teacherEmail } });

  let teacherUser;
  if (!existingTeacher) {
    const hashedPassword = await bcrypt.hash(teacherPassword, 12);
    teacherUser = await db.user.create({
      data: {
        email: teacherEmail,
        name: "Преподаватель",
        hashedPassword,
        role: "TEACHER",
        teacherProfile: {
          create: {
            bio: "Профессиональный преподаватель иврита с индивидуальным подходом к каждому ученику.",
            timezone: "Asia/Jerusalem",
            currency: "ILS",
          },
        },
      },
    });
    console.log("✅ Teacher created:", teacherEmail);
  } else {
    teacherUser = existingTeacher;
    console.log("ℹ️  Teacher already exists:", teacherEmail);
  }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: teacherUser.id } });
  if (!teacher) {
    throw new Error("Teacher profile not found");
  }

  // Create diagnostic questions for ZERO level
  const zeroQuestions = [
    {
      level: "ZERO" as const,
      questionNum: 1,
      type: "SINGLE_CHOICE" as const,
      textRu: "В каком направлении читается иврит?",
      options: JSON.stringify(["Слева направо", "Справа налево", "Сверху вниз", "Снизу вверх"]),
      correctAnswer: "Справа налево",
      explanation: "Иврит читается и пишется справа налево, в отличие от русского языка.",
    },
    {
      level: "ZERO" as const,
      questionNum: 2,
      type: "SINGLE_CHOICE" as const,
      textRu: "Сколько букв в ивритском алфавите?",
      options: JSON.stringify(["22", "26", "33", "28"]),
      correctAnswer: "22",
      explanation: "В ивритском алфавите 22 буквы.",
    },
    {
      level: "ZERO" as const,
      questionNum: 3,
      type: "SINGLE_CHOICE" as const,
      textRu: "Как будет «привет» на иврите?",
      options: JSON.stringify(["שלום", "תודה", "בוקר טוב", "ערב טוב"]),
      correctAnswer: "שלום",
      explanation: "Шалом (שלום) — это «мир», «привет» и «пока» на иврите.",
    },
    {
      level: "ZERO" as const,
      questionNum: 4,
      type: "SINGLE_CHOICE" as const,
      textRu: "Какая буква соответствует русской «А» в начале слова?",
      textHe: "א, ב, ג, ד",
      options: JSON.stringify(["א", "ב", "ג", "ד"]),
      correctAnswer: "א",
      explanation: "Алеф (א) — первая буква ивритского алфавита, соответствует букве А.",
    },
    {
      level: "ZERO" as const,
      questionNum: 5,
      type: "SINGLE_CHOICE" as const,
      textRu: "Что означает слово «תודה» (тода)?",
      options: JSON.stringify(["Привет", "Пожалуйста", "Спасибо", "До свидания"]),
      correctAnswer: "Спасибо",
      explanation: "Тода (תודה) означает «спасибо».",
    },
    {
      level: "ZERO" as const,
      questionNum: 6,
      type: "SINGLE_CHOICE" as const,
      textRu: "Как называются знаки гласных в иврите?",
      options: JSON.stringify(["Огласовки (ניקוד)", "Диакритика", "Акценты", "Суффиксы"]),
      correctAnswer: "Огласовки (ניקוד)",
      explanation: "Огласовки (никуд, ניקוד) — система знаков для обозначения гласных звуков.",
    },
    {
      level: "ZERO" as const,
      questionNum: 7,
      type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «לילה טוב» (лайла тов)?",
      options: JSON.stringify(["Доброе утро", "Добрый вечер", "Спокойной ночи", "Добрый день"]),
      correctAnswer: "Спокойной ночи",
      explanation: "Лайла тов (לילה טוב) — «спокойной ночи». Лайла — ночь, тов — хороший.",
    },
    {
      level: "ZERO" as const,
      questionNum: 8,
      type: "SINGLE_CHOICE" as const,
      textRu: "Есть ли в иврите заглавные буквы?",
      options: JSON.stringify(["Да, как в русском", "Нет, заглавных букв нет", "Только для имён", "Только в начале предложения"]),
      correctAnswer: "Нет, заглавных букв нет",
      explanation: "В иврите нет заглавных букв — все буквы одного размера.",
    },
    {
      level: "ZERO" as const,
      questionNum: 9,
      type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «כן» (кен)?",
      options: JSON.stringify(["Нет", "Может быть", "Да", "Не знаю"]),
      correctAnswer: "Да",
      explanation: "Кен (כן) — «да» на иврите.",
    },
    {
      level: "ZERO" as const,
      questionNum: 10,
      type: "SINGLE_CHOICE" as const,
      textRu: "Как будет «нет» на иврите?",
      options: JSON.stringify(["כן", "לא", "אין", "בלי"]),
      correctAnswer: "לא",
      explanation: "Ло (לא) — «нет» на иврите.",
    },
  ];

  // Check if questions already exist
  const existingCount = await db.diagnosticQuestion.count({ where: { level: "ZERO" } });
  if (existingCount === 0) {
    await db.diagnosticQuestion.createMany({ data: zeroQuestions });
    console.log("✅ Diagnostic questions created for ZERO level");
  }

  // ALEF level questions
  const alefQuestions = [
    {
      level: "ALEF" as const,
      questionNum: 1,
      type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «אני» (ани)?",
      options: JSON.stringify(["Ты", "Он", "Я", "Мы"]),
      correctAnswer: "Я",
      explanation: "Ани (אני) — местоимение «я» в иврите.",
    },
    {
      level: "ALEF" as const,
      questionNum: 2,
      type: "SINGLE_CHOICE" as const,
      textRu: "Как сказать «ты» (мужской род)?",
      options: JSON.stringify(["אני", "הוא", "אתה", "הם"]),
      correctAnswer: "אתה",
      explanation: "Ата (אתה) — «ты» мужского рода.",
    },
    {
      level: "ALEF" as const,
      questionNum: 3,
      type: "SINGLE_CHOICE" as const,
      textRu: "В иврите есть два рода. Какие?",
      options: JSON.stringify(["Мужской и женский", "Средний и общий", "Личный и безличный", "Одушевлённый и неодушевлённый"]),
      correctAnswer: "Мужской и женский",
      explanation: "В иврите два грамматических рода: мужской (захар) и женский (некева).",
    },
    {
      level: "ALEF" as const,
      questionNum: 4,
      type: "SINGLE_CHOICE" as const,
      textRu: "Как будет «книга» на иврите?",
      options: JSON.stringify(["ספר", "עט", "שולחן", "כיסא"]),
      correctAnswer: "ספר",
      explanation: "Сефер (ספר) — «книга».",
    },
    {
      level: "ALEF" as const,
      questionNum: 5,
      type: "SINGLE_CHOICE" as const,
      textRu: "Что такое «определённый артикль» в иврите?",
      options: JSON.stringify(["Буква ה (hе) в начале слова", "Буква ו (вав)", "Суффикс ים", "Суффикс ות"]),
      correctAnswer: "Буква ה (hе) в начале слова",
      explanation: "Определённый артикль ה (hа) прибавляется к началу слова и означает «тот самый, этот».",
    },
    {
      level: "ALEF" as const,
      questionNum: 6,
      type: "SINGLE_CHOICE" as const,
      textRu: "Как образуется множественное число у слов мужского рода?",
      options: JSON.stringify(["Суффикс ות", "Суффикс ים", "Суффикс ין", "Суффикс ות или ים"]),
      correctAnswer: "Суффикс ים",
      explanation: "Существительные мужского рода во множественном числе получают суффикс ים (им).",
    },
    {
      level: "ALEF" as const,
      questionNum: 7,
      type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «יש לי» (еш ли)?",
      options: JSON.stringify(["У меня нет", "У меня есть", "Мне нравится", "Я хочу"]),
      correctAnswer: "У меня есть",
      explanation: "Еш ли (יש לי) — «у меня есть».",
    },
    {
      level: "ALEF" as const,
      questionNum: 8,
      type: "SINGLE_CHOICE" as const,
      textRu: "Как будет «большой» (мужской род)?",
      options: JSON.stringify(["גדולה", "גדול", "קטן", "קטנה"]),
      correctAnswer: "גדול",
      explanation: "Гадоль (גדול) — «большой» в мужском роде. Гдола (גדולה) — женский род.",
    },
    {
      level: "ALEF" as const,
      questionNum: 9,
      type: "SINGLE_CHOICE" as const,
      textRu: "В предложении «הכלב גדול» (hakelev gadol) — что значит «hakelev»?",
      options: JSON.stringify(["Большой", "Собака", "Маленький", "Кот"]),
      correctAnswer: "Собака",
      explanation: "Келев (כלב) — собака. С артиклем ה: hаkelev (הכלב) — «собака» (определённо).",
    },
    {
      level: "ALEF" as const,
      questionNum: 10,
      type: "SINGLE_CHOICE" as const,
      textRu: "Как написать «школа» на иврите?",
      options: JSON.stringify(["בית ספר", "בית חולים", "בית כנסת", "בית קפה"]),
      correctAnswer: "בית ספר",
      explanation: "Бейт сефер (בית ספר) — буквально «дом книги», школа.",
    },
  ];

  const existingAlef = await db.diagnosticQuestion.count({ where: { level: "ALEF" } });
  if (existingAlef === 0) {
    await db.diagnosticQuestion.createMany({ data: alefQuestions });
    console.log("✅ Diagnostic questions created for ALEF level");
  }

  // Site settings
  const defaultSettings = [
    { key: "site.title", value: JSON.stringify("Алеф · Студия иврита") },
    { key: "site.subtitle", value: JSON.stringify("Профессиональное обучение ивриту с индивидуальным подходом") },
    { key: "site.description", value: JSON.stringify("Индивидуальные уроки иврита для русскоязычных взрослых с нуля до свободного владения") },
    { key: "site.contact.email", value: JSON.stringify(teacherEmail) },
    { key: "site.contact.telegram", value: JSON.stringify("") },
    { key: "site.contact.whatsapp", value: JSON.stringify("") },
    { key: "site.price.info", value: JSON.stringify("Стоимость занятий обсуждается индивидуально") },
  ];

  for (const setting of defaultSettings) {
    await db.siteSettings.upsert({
      where: { key: setting.key },
      update: {},
      create: { key: setting.key, value: JSON.parse(setting.value as string) },
    });
  }
  console.log("✅ Site settings initialized");

  console.log("🎉 Seed completed!");
  console.log("");
  console.log("📋 Login credentials:");
  console.log(`   Email: ${teacherEmail}`);
  console.log(`   Password: ${teacherPassword}`);
  console.log("");
  console.log("⚠️  Please change the password after first login!");
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect());
