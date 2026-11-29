/**
 * One-time fix: normalize exercise content/correctAnswer formats for seeded ZERO course.
 * - SINGLE_CHOICE/LETTER_EXERCISE/VOWEL_EXERCISE/TRANSLATE/DIALOGUE with string correctAnswer → {answer: "..."}
 * - MATCHING with [[left, right], ...] correctAnswer → {pairs: [{left, right}]}
 * - LETTER_EXERCISE/VOWEL_EXERCISE/TRANSLATE/DIALOGUE with {question, options} content → keep as SINGLE_CHOICE format
 *   (and change type to SINGLE_CHOICE so the engine uses the right component)
 */
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const db = new PrismaClient({ adapter });

async function main() {
  console.log("🔧 Fixing exercise formats...");

  // Find all ZERO level exercises
  const exercises = await db.exercise.findMany({
    where: { level: "ZERO" },
  });

  console.log(`Found ${exercises.length} ZERO-level exercises`);

  let fixed = 0;

  for (const ex of exercises) {
    const content = ex.content as Record<string, unknown>;
    const correctAnswer = ex.correctAnswer;
    let newType = ex.type;
    let newContent = content;
    let newCorrectAnswer: unknown = correctAnswer;
    let changed = false;

    // If correctAnswer is a plain string → wrap in {answer: "..."}
    if (typeof correctAnswer === "string") {
      newCorrectAnswer = { answer: correctAnswer };
      changed = true;
    }

    // If correctAnswer is an array of arrays [[left, right], ...] → {pairs: [{left, right}]}
    if (
      Array.isArray(correctAnswer) &&
      Array.isArray((correctAnswer as unknown[][])[0])
    ) {
      const pairs = (correctAnswer as [string, string][]).map(([left, right]) => ({ left, right }));
      newCorrectAnswer = { pairs };
      changed = true;
    }

    // LETTER_EXERCISE / VOWEL_EXERCISE / DIALOGUE with {question, options} → switch to SINGLE_CHOICE
    if (
      (ex.type === "LETTER_EXERCISE" || ex.type === "VOWEL_EXERCISE" || ex.type === "DIALOGUE") &&
      typeof content.question === "string" &&
      Array.isArray(content.options)
    ) {
      newType = "SINGLE_CHOICE";
      newContent = { question: content.question, options: content.options };
      changed = true;
    }

    // TRANSLATE with {text, direction, options} → switch to SINGLE_CHOICE
    if (
      ex.type === "TRANSLATE" &&
      typeof content.text === "string" &&
      Array.isArray(content.options)
    ) {
      newType = "SINGLE_CHOICE";
      newContent = { question: content.text, options: content.options };
      changed = true;
    }

    if (changed) {
      await db.exercise.update({
        where: { id: ex.id },
        data: {
          type: newType as never,
          content: newContent as never,
          correctAnswer: newCorrectAnswer as never,
        },
      });
      fixed++;
    }
  }

  console.log(`✅ Fixed ${fixed} exercises`);
  console.log("🎉 Done!");
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect());
