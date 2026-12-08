"use server";

import { PASSWORD_MIN } from "@/lib/password";
import { auth } from "@/auth";
import { db } from "@/server/db";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { signImpersonationToken } from "@/lib/impersonation";
import { currentTeacherId } from "@/server/services/demo";
import { HEBREW_LEVELS } from "@/lib/utils";

export async function generateStudentAccessToken(studentId: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") return null;

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } });
  if (!teacher) return null;

  const student = await db.studentProfile.findUnique({
    where: { id: studentId, teacherId: teacher.id },
    select: { user: { select: { id: true } } },
  });
  if (!student) return null;

  const token = await signImpersonationToken(student.user.id);
  return { token };
}

const createStudentSchema = z.object({
  firstName: z.string().min(1, "Введите имя"),
  lastName: z.string().min(1, "Введите фамилию"),
  email: z.string().trim().toLowerCase().email("Неверный формат email"),
  password: z.string().min(PASSWORD_MIN, `Минимум ${PASSWORD_MIN} символов`),
  phone: z.string().optional(),
  age: z.coerce.number().int().min(1).max(120).optional().nullable(),
  country: z.string().optional().nullable(),
  currentLevel: z.enum(["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE"]).default("ZERO"),
  goals: z.string().optional(),
  dateOfBirth: z.string().optional(),
  isMinor: z.boolean().default(false),
  guardianName: z.string().optional(),
  guardianContact: z.string().optional(),
});

export type CreateStudentInput = z.infer<typeof createStudentSchema>;

export async function createStudent(input: CreateStudentInput) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" };
  }

  const teacher = await db.teacherProfile.findUnique({
    where: { userId: session.user.id },
  });

  if (!teacher) {
    return { success: false, error: "Профиль преподавателя не найден" };
  }

  const parsed = createStudentSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0]?.message ?? "Ошибка валидации" };
  }

  const { firstName, lastName, email, password, phone, age, country, currentLevel, goals, isMinor, guardianName, guardianContact } = parsed.data;

  const existing = await db.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
  if (existing) {
    return { success: false, error: "Пользователь с таким email уже существует" };
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const user = await db.user.create({
    data: {
      email,
      name: `${firstName} ${lastName}`,
      hashedPassword,
      role: "STUDENT",
      studentProfile: {
        create: {
          firstName,
          lastName,
          phone,
          age: age ?? null,
          country: country ?? null,
          currentLevel: currentLevel as never,
          goals,
          isMinor,
          guardianName,
          guardianContact,
          teacherId: teacher.id,
        },
      },
    },
    include: { studentProfile: true },
  });

  revalidatePath("/teacher/students");

  return {
    success: true,
    data: { userId: user.id, studentId: user.studentProfile?.id },
  };
}

export async function updateStudentInfo(studentId: string, data: {
  age?: number | null
  country?: string | null
  phone?: string | null
  goals?: string | null
  guardianName?: string | null
  guardianContact?: string | null
}) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" };
  }
  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } });
  if (!teacher) return { success: false, error: "Профиль преподавателя не найден" };
  const student = await db.studentProfile.findFirst({ where: { id: studentId, teacherId: teacher.id } });
  if (!student) return { success: false, error: "Ученик не найден" };

  await db.studentProfile.update({
    where: { id: studentId },
    data: {
      age: data.age ?? null,
      country: data.country ?? null,
      phone: data.phone ?? null,
      goals: data.goals ?? null,
      guardianName: data.guardianName ?? null,
      guardianContact: data.guardianContact ?? null,
    },
  });

  revalidatePath(`/teacher/students/${studentId}`);
  return { success: true };
}

export async function updateStudentLevel(studentId: string, level: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" };
  }
  if (!(HEBREW_LEVELS as readonly string[]).includes(level)) return { success: false, error: "Неизвестный уровень" };

  const teacherId = await currentTeacherId();
  const res = await db.studentProfile.updateMany({
    where: { id: studentId, teacherId: teacherId ?? "-" },
    data: { currentLevel: level as never, updatedAt: new Date() },
  });
  if (!res.count) return { success: false, error: "Ученик не найден" };

  revalidatePath(`/teacher/students/${studentId}`);
  return { success: true };
}

export async function archiveStudent(studentId: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" };
  }

  const teacherId = await currentTeacherId();
  const res = await db.studentProfile.updateMany({
    where: { id: studentId, teacherId: teacherId ?? "-" },
    data: { archivedAt: new Date(), isActive: false },
  });
  if (!res.count) return { success: false, error: "Ученик не найден" };

  revalidatePath("/teacher/students");
  return { success: true };
}

export async function unarchiveStudent(studentId: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" };
  }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } });
  if (!teacher) return { success: false, error: "Профиль преподавателя не найден" };

  await db.studentProfile.update({
    where: { id: studentId, teacherId: teacher.id },
    data: { archivedAt: null, isActive: true },
  });

  revalidatePath("/teacher/students");
  return { success: true };
}

export async function deleteStudent(studentId: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" };
  }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } });
  if (!teacher) return { success: false, error: "Профиль преподавателя не найден" };

  const student = await db.studentProfile.findFirst({
    where: { id: studentId, teacherId: teacher.id },
    select: { userId: true },
  });
  if (!student) return { success: false, error: "Ученик не найден" };

  // Delete nested records first, then parent records, then profile and user
  await db.$transaction(async (tx) => {
    // Delete DiagnosticAttempts (child of DiagnosticSession)
    const diagSessions = await tx.diagnosticSession.findMany({
      where: { studentId },
      select: { id: true },
    });
    if (diagSessions.length > 0) {
      await tx.diagnosticAttempt.deleteMany({
        where: { sessionId: { in: diagSessions.map((s) => s.id) } },
      });
    }

    // Delete HomeworkSubmissions (child of HomeworkAssignment)
    const homeworks = await tx.homeworkAssignment.findMany({
      where: { studentId },
      select: { id: true },
    });
    if (homeworks.length > 0) {
      await tx.homeworkSubmission.deleteMany({
        where: { homeworkId: { in: homeworks.map((h) => h.id) } },
      });
    }

    // Delete all direct relations
    await tx.aiRecommendation.deleteMany({ where: { studentId } });
    await tx.progressRecord.deleteMany({ where: { studentId } });
    await tx.flashcardProgress.deleteMany({ where: { studentId } });
    await tx.diagnosticSession.deleteMany({ where: { studentId } });
    await tx.studyProgram.deleteMany({ where: { studentId } });
    await tx.enrollment.deleteMany({ where: { studentId } });
    await tx.homeworkAssignment.deleteMany({ where: { studentId } });
    await tx.lessonAssignment.deleteMany({ where: { studentId } });
    await tx.calendarEvent.deleteMany({ where: { studentId } });
    await tx.note.deleteMany({ where: { studentId } });
    await tx.studentProfile.delete({ where: { id: studentId } });
    await tx.user.delete({ where: { id: student.userId } });
  });

  revalidatePath("/teacher/students");
  return { success: true };
}

export async function resetStudentPassword(studentId: string, newPassword: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" };
  }
  if (newPassword.length < PASSWORD_MIN) {
    return { success: false, error: `Минимум ${PASSWORD_MIN} символов` };
  }

  const teacher = await db.teacherProfile.findUnique({ where: { userId: session.user.id } });
  if (!teacher) return { success: false, error: "Профиль преподавателя не найден" };

  const student = await db.studentProfile.findFirst({
    where: { id: studentId, teacherId: teacher.id },
    select: { userId: true },
  });
  if (!student) return { success: false, error: "Ученик не найден" };

  const hashedPassword = await bcrypt.hash(newPassword, 12);
  await db.user.update({
    where: { id: student.userId },
    // Signs the student out everywhere: whoever knew the old password loses access at once
    data: { hashedPassword, sessionVersion: { increment: 1 } },
  });

  revalidatePath(`/teacher/students/${studentId}`);
  return { success: true };
}

export async function changeOwnPassword(currentPassword: string, newPassword: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "STUDENT") {
    return { success: false, error: "Нет доступа" };
  }
  if (newPassword.length < PASSWORD_MIN) {
    return { success: false, error: `Новый пароль — минимум ${PASSWORD_MIN} символов` };
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { hashedPassword: true },
  });
  if (!user?.hashedPassword) {
    return { success: false, error: "Аккаунт не поддерживает смену пароля (вход через Google)" };
  }

  const isValid = await bcrypt.compare(currentPassword, user.hashedPassword);
  if (!isValid) {
    return { success: false, error: "Текущий пароль введён неверно" };
  }

  const hashed = await bcrypt.hash(newPassword, 12);
  // Signs out every device, this one too: the student signs in again with the new password
  await db.user.update({ where: { id: session.user.id }, data: { hashedPassword: hashed, sessionVersion: { increment: 1 } } });
  return { success: true };
}

// ── Student: their own details (Settings → «Мой профиль») ───────────────────

const ownProfileSchema = z.object({
  firstName: z.string().trim().min(1, "Укажите имя").max(60, "Слишком длинное имя"),
  lastName: z.string().trim().max(60, "Слишком длинная фамилия"),
  phone: z.string().trim().max(40, "Слишком длинный телефон").refine((v) => !v || /^[+\d\s()\-]{5,}$/.test(v), "Телефон — только цифры, +, пробелы и скобки"),
  telegram: z.string().trim().max(60, "Слишком длинный Telegram"),
  whatsapp: z.string().trim().max(40, "Слишком длинный WhatsApp"),
  goals: z.string().trim().max(1000, "Слишком длинный текст целей"),
});

export async function updateOwnProfile(input: z.input<typeof ownProfileSchema>) {
  const session = await auth();
  if (!session?.user || session.user.role !== "STUDENT") return { success: false, error: "Нет доступа" };
  const parsed = ownProfileSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Проверьте данные" };
  const d = parsed.data;
  const student = await db.studentProfile.findUnique({ where: { userId: session.user.id }, select: { id: true } });
  if (!student) return { success: false, error: "Профиль не найден" };

  await db.$transaction([
    db.studentProfile.update({
      where: { id: student.id },
      data: {
        firstName: d.firstName,
        lastName: d.lastName,
        phone: d.phone || null,
        telegram: d.telegram ? d.telegram.replace(/^https?:\/\/t\.me\//i, "").replace(/^@?/, "@") : null,
        whatsapp: d.whatsapp || null,
        goals: d.goals || null,
      },
    }),
    db.user.update({ where: { id: session.user.id }, data: { name: `${d.firstName} ${d.lastName}`.trim() } }),
  ]);
  revalidatePath("/student/settings");
  revalidatePath("/student");
  return { success: true };
}
