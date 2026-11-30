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

  // ALEF_PLUS level questions
  const alefPlusQuestions = [
    {
      level: "ALEF_PLUS" as const, questionNum: 1, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «אתמול» (этмоль)?",
      options: JSON.stringify(["Сегодня", "Завтра", "Вчера", "Сейчас"]),
      correctAnswer: "Вчера",
      explanation: "Этмоль (אתמול) — «вчера». Hайом (היום) — сегодня, махар (מחר) — завтра.",
    },
    {
      level: "ALEF_PLUS" as const, questionNum: 2, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильную форму глагола «идти» в настоящем времени (я иду — мужской род):",
      options: JSON.stringify(["הולכת", "הלכתי", "הולך", "ילך"]),
      correctAnswer: "הולך",
      explanation: "Hолех (הולך) — «я/он иду/идёт» (мужской род, наст. время). Hолехет (הולכת) — женский род.",
    },
    {
      level: "ALEF_PLUS" as const, questionNum: 3, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «אני אוהב קפה» (ани оhев кафе)",
      options: JSON.stringify(["Я пью кофе", "Я люблю кофе", "У меня есть кофе", "Я хочу кофе"]),
      correctAnswer: "Я люблю кофе",
      explanation: "Оhев (אוהב) — «люблю» (мужской род). Оhэвет (אוהבת) — женский род.",
    },
    {
      level: "ALEF_PLUS" as const, questionNum: 4, type: "SINGLE_CHOICE" as const,
      textRu: "Как будет «красивый» (мужской род)?",
      options: JSON.stringify(["יפה", "יפות", "יפים", "יפה (для обоих родов)"]),
      correctAnswer: "יפה (для обоих родов)",
      explanation: "Прилагательное יפה (яфе/яфа) — одна форма для обоих родов в единственном числе.",
    },
    {
      level: "ALEF_PLUS" as const, questionNum: 5, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «אין לי» (эйн ли)?",
      options: JSON.stringify(["У меня есть", "Я не знаю", "У меня нет", "Мне не нравится"]),
      correctAnswer: "У меня нет",
      explanation: "Эйн ли (אין לי) — «у меня нет». Противоположность: еш ли (יש לי) — «у меня есть».",
    },
    {
      level: "ALEF_PLUS" as const, questionNum: 6, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильный перевод: «הוא עובד בבית»",
      textHe: "הוא עובד בבית",
      options: JSON.stringify(["Он работает дома", "Он живёт дома", "Он учится дома", "Он отдыхает дома"]),
      correctAnswer: "Он работает дома",
      explanation: "Овед (עובד) — «работает». Баит (בית) — «дом», с предлогом ב — «дома/в доме».",
    },
    {
      level: "ALEF_PLUS" as const, questionNum: 7, type: "SINGLE_CHOICE" as const,
      textRu: "Как образуется прошедшее время (прошлое «я» — мужской род)?",
      options: JSON.stringify(["Суффикс תי-", "Префикс א-", "Суффикс ים-", "Не изменяется"]),
      correctAnswer: "Суффикс תי-",
      explanation: "В глаголах прошедшего времени «я» (мужской и женский) получает суффикс -ти (תי). Например: катавти (כתבתי) — я написал(а).",
    },
    {
      level: "ALEF_PLUS" as const, questionNum: 8, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «מה שמך?» (ма шимха?)",
      options: JSON.stringify(["Как дела?", "Сколько тебе лет?", "Как тебя зовут?", "Откуда ты?"]),
      correctAnswer: "Как тебя зовут?",
      explanation: "Ма шимха (מה שמך?) — «Как тебя зовут?» (к мужчине). Шем (שם) — «имя».",
    },
    {
      level: "ALEF_PLUS" as const, questionNum: 9, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «לאט לאט» (леат леат)?",
      options: JSON.stringify(["Быстро-быстро", "Медленно-медленно / понемногу", "Всё хорошо", "Снова и снова"]),
      correctAnswer: "Медленно-медленно / понемногу",
      explanation: "Леат леат (לאט לאט) — «медленно» или «постепенно, понемногу». Частое выражение в разговорном иврите.",
    },
    {
      level: "ALEF_PLUS" as const, questionNum: 10, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильное предложение «Я не понимаю» (женский род):",
      options: JSON.stringify(["אני לא מבין", "אני לא מבינה", "אני לא הבנתי", "אני לא יבין"]),
      correctAnswer: "אני לא מבינה",
      explanation: "Мевина (מבינה) — «понимает/понимаю» в женском роде настоящего времени. Мевин (מבין) — мужской.",
    },
  ];

  const existingAlefPlus = await db.diagnosticQuestion.count({ where: { level: "ALEF_PLUS" } });
  if (existingAlefPlus === 0) {
    await db.diagnosticQuestion.createMany({ data: alefPlusQuestions });
    console.log("✅ Diagnostic questions created for ALEF_PLUS level");
  }

  // BET level questions
  const betQuestions = [
    {
      level: "BET" as const, questionNum: 1, type: "SINGLE_CHOICE" as const,
      textRu: "Что такое «בניין» (биньян) в ивритской грамматике?",
      options: JSON.stringify(["Система спряжения глаголов", "Тип существительного", "Вид прилагательного", "Правило ударения"]),
      correctAnswer: "Система спряжения глаголов",
      explanation: "Биньян (בניין) — «строение», система глагольного словообразования. Есть 7 биньянов в иврите.",
    },
    {
      level: "BET" as const, questionNum: 2, type: "SINGLE_CHOICE" as const,
      textRu: "В биньяне פָּעַל (паъль) — какое значение чаще всего?",
      options: JSON.stringify(["Пассивное", "Активное/основное", "Возвратное", "Причинительное"]),
      correctAnswer: "Активное/основное",
      explanation: "Паъль (פָּעַל) — самый распространённый биньян с активным значением: катав (כתב) — писал, шамар (שמר) — хранил.",
    },
    {
      level: "BET" as const, questionNum: 3, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «הם דיברו עברית»",
      textHe: "הם דיברו עברית",
      options: JSON.stringify(["Они говорят на иврите", "Они говорили на иврите", "Они будут говорить на иврите", "Они учат иврит"]),
      correctAnswer: "Они говорили на иврите",
      explanation: "Дибру (דיברו) — «говорили» (прошедшее время, мн.ч., биньян пиэль). Иврит (עברית) — «иврит».",
    },
    {
      level: "BET" as const, questionNum: 4, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильную форму будущего времени: «она напишет»",
      options: JSON.stringify(["יכתוב", "כתבה", "תכתוב", "כותבת"]),
      correctAnswer: "תכתוב",
      explanation: "Тихтов (תכתוב) — «она напишет» (биньян паъль, будущее время, женский род). Иктов (יכתוב) — «он напишет».",
    },
    {
      level: "BET" as const, questionNum: 5, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает суффикс «שֶׁלִּי» (шели)?",
      options: JSON.stringify(["Мой/Моя", "Твой/Твоя (м.р.)", "Его", "Наш"]),
      correctAnswer: "Мой/Моя",
      explanation: "Шели (שלי) — «мой/моя». Шелха (שלך) — твой (м.р.), шелах (שלך с другим ударением) — твоя (ж.р.).",
    },
    {
      level: "BET" as const, questionNum: 6, type: "SINGLE_CHOICE" as const,
      textRu: "Какой предлог означает «с» (вместе с кем-то)?",
      options: JSON.stringify(["ב", "ל", "עם", "מ"]),
      correctAnswer: "עם",
      explanation: "Им (עם) — «с» в значении совместности. Ба (ב) — в/на, лe (ל) — к/для, ми (מ) — от/из.",
    },
    {
      level: "BET" as const, questionNum: 7, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «צריך לאכול» (цариг леэхоль)",
      options: JSON.stringify(["Нужно позвонить", "Нужно поесть", "Нужно идти", "Нужно купить"]),
      correctAnswer: "Нужно поесть",
      explanation: "Цариг (צריך) — «нужно/надо». Леэхоль (לאכול) — «есть/кушать» (инфинитив). Леэхоль от шореш א-כ-ל.",
    },
    {
      level: "BET" as const, questionNum: 8, type: "SINGLE_CHOICE" as const,
      textRu: "Что такое «שורש» (шореш)?",
      options: JSON.stringify(["Корень слова (3–4 буквы)", "Суффикс существительного", "Артикль", "Вид глагола"]),
      correctAnswer: "Корень слова (3–4 буквы)",
      explanation: "Шореш (שורש) — корень, обычно из 3 букв. Например, שורש כ-ת-ב — основа слов писать, письмо, писатель.",
    },
    {
      level: "BET" as const, questionNum: 9, type: "SINGLE_CHOICE" as const,
      textRu: "В предложении «אני לומד עברית» — «למד» в каком времени?",
      textHe: "אני לומד עברית",
      options: JSON.stringify(["Прошедшее", "Настоящее", "Будущее", "Инфинитив"]),
      correctAnswer: "Настоящее",
      explanation: "Ломед (לומד) — «учусь/учит» (настоящее время, биньян паъль). Прош.: ламадти (למדתי). Буд.: илмад (ילמד).",
    },
    {
      level: "BET" as const, questionNum: 10, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «כבר» (квар)?",
      options: JSON.stringify(["Ещё не", "Всё ещё", "Уже", "Никогда"]),
      correctAnswer: "Уже",
      explanation: "Квар (כבר) — «уже». Адаин (עדיין) — «всё ещё». Адаин ло (עדיין לא) — «ещё не».",
    },
  ];

  const existingBet = await db.diagnosticQuestion.count({ where: { level: "BET" } });
  if (existingBet === 0) {
    await db.diagnosticQuestion.createMany({ data: betQuestions });
    console.log("✅ Diagnostic questions created for BET level");
  }

  // GIMEL level questions
  const gimelQuestions = [
    {
      level: "GIMEL" as const, questionNum: 1, type: "SINGLE_CHOICE" as const,
      textRu: "В биньяне הִפְעִיל (hифъиль) — типичное значение:",
      options: JSON.stringify(["Пассивное действие", "Возвратное действие", "Причинительное (заставить делать)", "Усиленное действие"]),
      correctAnswer: "Причинительное (заставить делать)",
      explanation: "Hифъиль: hодиа (הודיע) — сообщил (заставил знать). Пиэль — усиленное. Нифъаль — возвратное/пассивное.",
    },
    {
      level: "GIMEL" as const, questionNum: 2, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «הספר נקרא על ידי התלמיד»",
      textHe: "הספר נקרא על ידי התלמיד",
      options: JSON.stringify(["Студент читает книгу", "Книга была прочитана студентом", "Студент купил книгу", "Книга упала"]),
      correctAnswer: "Книга была прочитана студентом",
      explanation: "Нифъаль — пассивный биньян. Никра (נקרא) — «был прочитан». Аль йедей (על ידי) — «посредством/студентом».",
    },
    {
      level: "GIMEL" as const, questionNum: 3, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильное продолжение условного предложения: «אם תבוא, ___»",
      options: JSON.stringify(["אם תבוא, אני שמח", "אם תבוא, אני ישמח", "אם תבוא, אשמח", "אם תבוא, שמחתי"]),
      correctAnswer: "אם תבוא, אשמח",
      explanation: "В реальном условии: им тавоа (אם תבוא) — если придёшь, исмах (אשמח) — я обрадуюсь (буд. вр. 1 л.).",
    },
    {
      level: "GIMEL" as const, questionNum: 4, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «בכל זאת» (бехоль зот)?",
      options: JSON.stringify(["Поэтому", "Тем не менее / всё же", "Следовательно", "Например"]),
      correctAnswer: "Тем не менее / всё же",
      explanation: "Бехоль зот (בכל זאת) — «тем не менее, всё же». Частый разговорный оборот.",
    },
    {
      level: "GIMEL" as const, questionNum: 5, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «הוא הצליח לסיים את המשימה»",
      textHe: "הוא הצליח לסיים את המשימה",
      options: JSON.stringify(["Он начал задание", "Ему не удалось выполнить задание", "Ему удалось завершить задание", "Он помог с заданием"]),
      correctAnswer: "Ему удалось завершить задание",
      explanation: "hиצliax (הצליח) — «удалось/добился успеха» (биньян hифъиль). Лесайем (לסיים) — «завершить».",
    },
    {
      level: "GIMEL" as const, questionNum: 6, type: "SINGLE_CHOICE" as const,
      textRu: "Какой биньян образует возвратное/взаимное значение?",
      options: JSON.stringify(["פָּעַל", "פִּיעֵל", "הִתְפַּעֵל", "הִפְעִיל"]),
      correctAnswer: "הִתְפַּעֵל",
      explanation: "hитпаэль (הִתְפַּעֵל) — возвратный биньян. Hитrahez (התרחץ) — «помылся (сам)». Hitkatev (התכתב) — «переписывался».",
    },
    {
      level: "GIMEL" as const, questionNum: 7, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает частица «ש» (ше) в начале придаточного?",
      options: JSON.stringify(["И", "Или", "Что/который", "Но"]),
      correctAnswer: "Что/который",
      explanation: "Ше (ש) — «что, который». Hаиш ше-ани рое (האיש שאני רואה) — «мужчина, которого я вижу».",
    },
    {
      level: "GIMEL" as const, questionNum: 8, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «יש לי ספק» (еш ли сафек)",
      options: JSON.stringify(["У меня нет сомнений", "Я уверен", "У меня есть сомнение", "Мне кажется"]),
      correctAnswer: "У меня есть сомнение",
      explanation: "Сафек (ספק) — «сомнение». Еш ли сафек — «у меня есть сомнение». Эйн сафек (אין ספק) — «нет сомнений».",
    },
    {
      level: "GIMEL" as const, questionNum: 9, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите синоним слова «מהיר» (махир — быстрый):",
      options: JSON.stringify(["איטי", "חזק", "זריז", "שקט"]),
      correctAnswer: "זריז",
      explanation: "Зариз (זריז) — «ловкий, быстрый, проворный». Ити (איטי) — медленный, хазак (חזק) — сильный, шакет (שקט) — тихий.",
    },
    {
      level: "GIMEL" as const, questionNum: 10, type: "SINGLE_CHOICE" as const,
      textRu: "Что значит «לדעתי» (ледаати)?",
      options: JSON.stringify(["Насколько я знаю", "По-моему / на мой взгляд", "Я думаю, что", "Я предполагаю"]),
      correctAnswer: "По-моему / на мой взгляд",
      explanation: "Ледаати (לדעתי) — буквально «по знанию моему», т.е. «по-моему, на мой взгляд». Деа (דעה) — мнение, знание.",
    },
  ];

  const existingGimel = await db.diagnosticQuestion.count({ where: { level: "GIMEL" } });
  if (existingGimel === 0) {
    await db.diagnosticQuestion.createMany({ data: gimelQuestions });
    console.log("✅ Diagnostic questions created for GIMEL level");
  }

  // DALET level questions
  const daletQuestions = [
    {
      level: "DALET" as const, questionNum: 1, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает идиома «לשבור את הראש» (лишбор эт hараош)?",
      options: JSON.stringify(["Упасть и удариться", "Ломать голову (думать)", "Быть злым", "Не понимать"]),
      correctAnswer: "Ломать голову (думать)",
      explanation: "Лишбор эт hараош (לשבור את הראש) — «ломать голову», т.е. очень напряжённо думать.",
    },
    {
      level: "DALET" as const, questionNum: 2, type: "SINGLE_CHOICE" as const,
      textRu: "В предложении «אני רוצה שתבוא» — форма «שתבוא» выражает:",
      textHe: "אני רוצה שתבוא",
      options: JSON.stringify(["Прямую речь", "Пожелание/волеизъявление (ирrealis)", "Факт", "Вопрос"]),
      correctAnswer: "Пожелание/волеизъявление (ирrealis)",
      explanation: "После роце (רוצה) — хочу, используется буд. вр. в значении ирреалиса: «хочу, чтобы ты пришёл».",
    },
    {
      level: "DALET" as const, questionNum: 3, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «לא כדאי לדחות את זה» (ло кадаи лидхот эт зе)",
      options: JSON.stringify(["Не стоит откладывать это", "Нельзя делать это", "Это невозможно", "Не нужно говорить об этом"]),
      correctAnswer: "Не стоит откладывать это",
      explanation: "Кадаи (כדאי) — «стоит, выгодно». Лидхот (לדחות) — «откладывать, переносить». Ло кадаи — «не стоит».",
    },
    {
      level: "DALET" as const, questionNum: 4, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «על פי» (аль пи)?",
      options: JSON.stringify(["На рту", "Согласно / по словам", "Несмотря на", "Вместо"]),
      correctAnswer: "Согласно / по словам",
      explanation: "Аль пи (על פי) — «согласно, по словам, по мнению». Аль пи hахок (על פי החוק) — «согласно закону».",
    },
    {
      level: "DALET" as const, questionNum: 5, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильный перевод: «הוא נאלץ לחכות שעה»",
      textHe: "הוא נאלץ לחכות שעה",
      options: JSON.stringify(["Он решил подождать час", "Он захотел подождать час", "Он был вынужден ждать час", "Он успел подождать час"]),
      correctAnswer: "Он был вынужден ждать час",
      explanation: "Нэлац (נאלץ) — «был вынужден» (биньян нифъаль от а-л-ц). Лехакот (לחכות) — «ждать». Шаа (שעה) — «час».",
    },
    {
      level: "DALET" as const, questionNum: 6, type: "SINGLE_CHOICE" as const,
      textRu: "Что такое «גוף שלישי» (гуф шлиши)?",
      options: JSON.stringify(["Первое лицо (я/мы)", "Второе лицо (ты/вы)", "Третье лицо (он/она/они)", "Безличная форма"]),
      correctAnswer: "Третье лицо (он/она/они)",
      explanation: "Гуф шлиши (גוף שלישי) — «третье лицо»: hу (הוא), hи (היא), hем (הם), hен (הן).",
    },
    {
      level: "DALET" as const, questionNum: 7, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите идиому: «לתת יד» (латет яд)",
      options: JSON.stringify(["Поздороваться за руку", "Помочь / содействовать", "Ударить", "Показывать"]),
      correctAnswer: "Помочь / содействовать",
      explanation: "Латет яд (לתת יד) — «дать руку», т.е. помочь, содействовать, сыграть на руку.",
    },
    {
      level: "DALET" as const, questionNum: 8, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «בניגוד ל» (бениgud ле)?",
      options: JSON.stringify(["В отличие от / в противоположность", "Благодаря", "Несмотря на", "По поводу"]),
      correctAnswer: "В отличие от / в противоположность",
      explanation: "Бениgud ле (בניגוד ל) — «в противоположность, в отличие от». Нигud (ניגוד) — «противоречие, противоположность».",
    },
    {
      level: "DALET" as const, questionNum: 9, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильное существительное от глагола «לחשוב» (лахшов — думать):",
      options: JSON.stringify(["חשיבה", "חשוב", "מחשבון", "חישוב"]),
      correctAnswer: "חשיבה",
      explanation: "Хашива (חשיבה) — «мышление, думание» (отглагольное существительное). Махшев (מחשב) — компьютер. Хишув (חישוב) — расчёт.",
    },
    {
      level: "DALET" as const, questionNum: 10, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «אין ברירה» (эйн бpирá)?",
      options: JSON.stringify(["Нет выхода / нет выбора", "Нет проблем", "Нет сомнений", "Нет разницы"]),
      correctAnswer: "Нет выхода / нет выбора",
      explanation: "Эйн бpира (אין ברירה) — «нет выбора, нет иного варианта». Брира (ברירה) — «выбор, вариант».",
    },
  ];

  const existingDalet = await db.diagnosticQuestion.count({ where: { level: "DALET" } });
  if (existingDalet === 0) {
    await db.diagnosticQuestion.createMany({ data: daletQuestions });
    console.log("✅ Diagnostic questions created for DALET level");
  }

  // HE level questions
  const heQuestions = [
    {
      level: "HE" as const, questionNum: 1, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильную форму сослагательного наклонения в прошедшем: «если бы я знал»",
      options: JSON.stringify(["אם אדע", "אם ידעתי", "לו ידעתי", "כשידעתי"]),
      correctAnswer: "לו ידעתי",
      explanation: "Лу (לו) + прошедшее время выражает нереальное условие прошедшего: лу ядати (לו ידעתי) — «если бы я знал».",
    },
    {
      level: "HE" as const, questionNum: 2, type: "SINGLE_CHOICE" as const,
      textRu: "Что такое «סמיכות» (смихут)?",
      options: JSON.stringify(["Превосходная степень", "Конструкция сопряжённого состояния (А-of-Б)", "Вид глагольного управления", "Суффиксальное склонение"]),
      correctAnswer: "Конструкция сопряжённого состояния (А-of-Б)",
      explanation: "Смихут (סמיכות) — конструкция «Х Х» без артикля на первом слове: бейт-сефер (בית ספר) = «школа». Аналог русского родительного падежа.",
    },
    {
      level: "HE" as const, questionNum: 3, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «לא עלינו» (ло алейну)",
      options: JSON.stringify(["Не о нас", "Не на нас", "Не дай Бог (это случится с нами)", "Мы не виноваты"]),
      correctAnswer: "Не дай Бог (это случится с нами)",
      explanation: "Ло алейну (לא עלינו) — формульное выражение «не дай Бог, пусть это не случится с нами», говорят о несчастье.",
    },
    {
      level: "HE" as const, questionNum: 4, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «מן הסתם» (мин hастам)?",
      options: JSON.stringify(["В конечном счёте", "По всей видимости / наверное", "Без причины", "В принципе"]),
      correctAnswer: "По всей видимости / наверное",
      explanation: "Мин hастам (מן הסתם) — «наверное, по всей видимости». Разговорное выражение, очень распространено в современном иврите.",
    },
    {
      level: "HE" as const, questionNum: 5, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильный биньян для значения «быть построенным»:",
      options: JSON.stringify(["פָּעַל", "פִּיעֵל", "נִפְעַל", "הִתְפַּעֵל"]),
      correctAnswer: "נִפְעַל",
      explanation: "Нифъаль (נִפְעַל) — основной пассивный биньян. Нивна (נבנה) — «был построен». Также выражает возвратность.",
    },
    {
      level: "HE" as const, questionNum: 6, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «יהיה מה שיהיה» (ихье ма шейихье)",
      options: JSON.stringify(["Что будет, то будет", "Что бы ни случилось", "Пусть будет по-твоему", "Всё будет хорошо"]),
      correctAnswer: "Что будет, то будет",
      explanation: "Ихье ма шейихье (יהיה מה שיהיה) — «будь что будет», буквально «будет то, что будет». Выражение фатализма.",
    },
    {
      level: "HE" as const, questionNum: 7, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «לצאת מגדרו» (лацет мигдаро)?",
      options: JSON.stringify(["Выйти из дома", "Выйти за рамки, превзойти себя", "Уйти с работы", "Вести себя странно"]),
      correctAnswer: "Выйти за рамки, превзойти себя",
      explanation: "Лацет мигдаро (לצאת מגדרו) — «выйти за рамки, превзойти себя, сделать нечто исключительное». Гэдер (גדר) — «забор, рамки».",
    },
    {
      level: "HE" as const, questionNum: 8, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «הוא עמד על דעתו»",
      textHe: "הוא עמד על דעתו",
      options: JSON.stringify(["Он изменил своё мнение", "Он настоял на своём", "Он поделился мнением", "Он засомневался"]),
      correctAnswer: "Он настоял на своём",
      explanation: "Амад аль дaато (עמד על דעתו) — «стоял на своём мнении», т.е. настоял, не уступил. Амад аль (עמד על) — «стоять на, настаивать».",
    },
    {
      level: "HE" as const, questionNum: 9, type: "SINGLE_CHOICE" as const,
      textRu: "Что такое «גוף נסתר» (гуф ниstar) в грамматической традиции?",
      options: JSON.stringify(["Первое лицо", "Второе лицо", "Третье лицо (он/она)", "Безличная форма"]),
      correctAnswer: "Третье лицо (он/она)",
      explanation: "В традиционной ивритской грамматике: гуф ришон (ראשון) — 1 л., гуф шени (שני) — 2 л., гуф шлиши/нисtar (נסתר) — 3 л.",
    },
    {
      level: "HE" as const, questionNum: 10, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «לכאורה» (лехеора)",
      options: JSON.stringify(["Поэтому", "По всей видимости / кажется, что", "Несмотря на это", "Однако"]),
      correctAnswer: "По всей видимости / кажется, что",
      explanation: "Лехеора (לכאורה) — «казалось бы, на первый взгляд, по всей видимости». Книжный оборот, употребляется в прессе и юридическом языке.",
    },
  ];

  const existingHe = await db.diagnosticQuestion.count({ where: { level: "HE" } });
  if (existingHe === 0) {
    await db.diagnosticQuestion.createMany({ data: heQuestions });
    console.log("✅ Diagnostic questions created for HE level");
  }

  // YAEL level questions
  const yaelQuestions = [
    {
      level: "YAEL" as const, questionNum: 1, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает библейское выражение «וְאַהַבְתָּ לְרֵעֲךָ כָּמוֹךָ» (веаhавта лереаха камоха)?",
      options: JSON.stringify(["И бойся Господа Бога своего", "И возлюби ближнего своего, как самого себя", "И соблюдай заповеди", "И помни день субботний"]),
      correctAnswer: "И возлюби ближнего своего, как самого себя",
      explanation: "Вайикра 19:18 — «И возлюби ближнего своего, как самого себя» (Левит). Одна из центральных заповедей Торы.",
    },
    {
      level: "YAEL" as const, questionNum: 2, type: "SINGLE_CHOICE" as const,
      textRu: "Что такое «לשון נקייה» (лашон некийа)?",
      options: JSON.stringify(["Высокий стиль речи", "Эвфемизм (мягкое выражение)", "Сленг", "Иностранные заимствования"]),
      correctAnswer: "Эвфемизм (мягкое выражение)",
      explanation: "Лашон некийа (לשון נקייה) — «чистый язык», эвфемизм. Например, «нифтар» (נפטר) — «ушедший» вместо «умер».",
    },
    {
      level: "YAEL" as const, questionNum: 3, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «יצא מן הכלל» (яца мин hаклаль)",
      options: JSON.stringify(["Нарушил правило", "Является исключением из правила", "Нарушил порядок", "Вышел из строя"]),
      correctAnswer: "Является исключением из правила",
      explanation: "Яца мин hаклаль (יצא מן הכלל) — «вышел из правила», т.е. является исключением. Клаль (כלל) — правило, принцип.",
    },
    {
      level: "YAEL" as const, questionNum: 4, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите правильный форму инфинитива биньяна פֻּעַל (пуаль) от корня כ-ת-ב:",
      options: JSON.stringify(["לכתוב", "לכתב", "להיכתב", "לכתיב"]),
      correctAnswer: "להיכתב",
      explanation: "Пуаль не имеет инфинитива; ему соответствует нифъаль: леhикатев (להיכתב) — «быть написанным». Пуаль — только прош./наст. время.",
    },
    {
      level: "YAEL" as const, questionNum: 5, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «אין חכם כבעל ניסיון» (эйн хахам кевааль ниссайон)?",
      options: JSON.stringify(["Мудрость важнее опыта", "Нет мудрее того, у кого есть опыт", "Опыт ничему не учит", "Только умные учатся на опыте"]),
      correctAnswer: "Нет мудрее того, у кого есть опыт",
      explanation: "Пословица: «Нет мудреца, равного опытному». Баал ниссайон (בעל ניסיון) — «обладающий опытом».",
    },
    {
      level: "YAEL" as const, questionNum: 6, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите газетный заголовок: «הממשלה מתכוונת להוריד את המסים»",
      textHe: "הממשלה מתכוונת להוריד את המסים",
      options: JSON.stringify(["Правительство повышает налоги", "Правительство намерено снизить налоги", "Правительство отменяет налоги", "Правительство обсуждает налоги"]),
      correctAnswer: "Правительство намерено снизить налоги",
      explanation: "Митkavent (מתכוונת) — «намерена». Лehorid (להוריד) — «снизить/опустить». Масим (מסים) — «налоги». Hамемшала (הממשלה) — «правительство».",
    },
    {
      level: "YAEL" as const, questionNum: 7, type: "SINGLE_CHOICE" as const,
      textRu: "Что означает «נשמה יתרה» (нешама йетера)?",
      options: JSON.stringify(["Дополнительная душа (в Шаббат)", "Мёртвая душа", "Добрая душа", "Старая душа"]),
      correctAnswer: "Дополнительная душа (в Шаббат)",
      explanation: "По еврейской традиции, в субботу (Шаббат) каждый получает нешама йетера (נשמה יתרה) — дополнительную душу.",
    },
    {
      level: "YAEL" as const, questionNum: 8, type: "SINGLE_CHOICE" as const,
      textRu: "Выберите синоним слова «מלומד» (мелумад) в высоком стиле:",
      options: JSON.stringify(["חכם", "אינטלקטואל", "בקיא", "משכיל"]),
      correctAnswer: "משכיל",
      explanation: "Маскиль (משכיל) — «просвещённый, образованный человек» (высокий стиль). Также — движение Hаскала (еврейского Просвещения).",
    },
    {
      level: "YAEL" as const, questionNum: 9, type: "SINGLE_CHOICE" as const,
      textRu: "В юридическом/официальном тексте «מכוח» (микоах) означает:",
      options: JSON.stringify(["С силой", "Силой оружия", "В силу / на основании", "Из-за силы"]),
      correctAnswer: "В силу / на основании",
      explanation: "Микоах (מכוח) — официальный оборот «в силу, на основании»: микоах hахок (מכוח החוק) — «в силу закона».",
    },
    {
      level: "YAEL" as const, questionNum: 10, type: "SINGLE_CHOICE" as const,
      textRu: "Переведите: «דברים שבלב אינם דברים» (дварим шебалев эйнам дварим)",
      options: JSON.stringify(["Слова идут от сердца", "Слова, сказанные в сердцах (про себя), — не слова (не имеют юридической силы)", "Мысли важнее слов", "Говори то, что у тебя на сердце"]),
      correctAnswer: "Слова, сказанные в сердцах (про себя), — не слова (не имеют юридической силы)",
      explanation: "Юридическая максима Талмуда: намерение, не выраженное вслух, не имеет правовой силы. Шебалев (שבלב) — «в сердце, про себя».",
    },
  ];

  const existingYael = await db.diagnosticQuestion.count({ where: { level: "YAEL" } });
  if (existingYael === 0) {
    await db.diagnosticQuestion.createMany({ data: yaelQuestions });
    console.log("✅ Diagnostic questions created for YAEL level");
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
