"use server";

import { auth } from "@/auth";
import { db } from "@/server/db";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { signImpersonationToken } from "@/lib/impersonation";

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
  email: z.string().email("Неверный формат email"),
  password: z.string().min(6, "Минимум 6 символов"),
  phone: z.string().optional(),
  currentLevel: z.enum(["ZERO", "ALEF", "ALEF_PLUS", "BET", "GIMEL", "DALET", "HE", "YAEL"]).default("ZERO"),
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

  const { firstName, lastName, email, password, phone, currentLevel, goals, isMinor, guardianName, guardianContact } = parsed.data;

  const existing = await db.user.findUnique({ where: { email } });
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

export async function updateStudentLevel(studentId: string, level: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" };
  }

  await db.studentProfile.update({
    where: { id: studentId },
    data: { currentLevel: level as never, updatedAt: new Date() },
  });

  revalidatePath(`/teacher/students/${studentId}`);
  return { success: true };
}

export async function archiveStudent(studentId: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "TEACHER") {
    return { success: false, error: "Нет доступа" };
  }

  await db.studentProfile.update({
    where: { id: studentId },
    data: { archivedAt: new Date(), isActive: false },
  });

  revalidatePath("/teacher/students");
  return { success: true };
}
