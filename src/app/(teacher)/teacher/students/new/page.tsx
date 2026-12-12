"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createStudent } from "@/server/actions/students";
import { toast } from "sonner";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { HEBREW_LEVELS, getLevelLabel } from "@/lib/utils";
import { cn } from "@/lib/utils";

export default function NewStudentPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    phone: "",
    age: "",
    country: "",
    currentLevel: "ZERO" as const,
    goals: "",
    isMinor: false,
    guardianName: "",
    guardianContact: "",
  });

  function handleChange(key: string, value: string | boolean) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await createStudent({
        ...form,
        age: form.age ? Number(form.age) : null,
        country: form.country || null,
        currentLevel: form.currentLevel as "ZERO" | "ALEF" | "ALEF_PLUS" | "BET" | "GIMEL" | "DALET" | "HE",
        isMinor: form.isMinor,
      });

      if (result.success) {
        toast.success("Ученик создан успешно");
        router.push(`/teacher/students/${result.data?.studentId}`);
      } else {
        toast.error(result.error ?? "Ошибка при создании ученика");
      }
    } catch {
      toast.error("Произошла ошибка. Попробуйте снова.");
    } finally {
      setLoading(false);
    }
  }

  const levelColors: Record<string, string> = {
    ZERO: "border-gray-300 bg-gray-50",
    ALEF: "border-blue-300 bg-blue-50",
    ALEF_PLUS: "border-indigo-300 bg-indigo-50",
    BET: "border-violet-300 bg-violet-50",
    GIMEL: "border-purple-300 bg-purple-50",
    DALET: "border-fuchsia-300 bg-fuchsia-50",
    HE: "border-pink-300 bg-pink-50",
    YAEL: "border-rose-300 bg-rose-50",
  };

  return (
    <div className="p-6 max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button asChild variant="ghost" size="icon">
          <Link aria-label="Назад к ученикам" href="/teacher/students">
            <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" />
          </Link>
        </Button>
        <div>
          <h1 className="text-h2 leading-tight text-lx-text sm:text-h1">Добавить ученика</h1>
          <p className="text-muted-foreground text-small">Создайте аккаунт для нового ученика</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Personal Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-body">Личная информация</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName">Имя *</Label>
                <Input
                  id="firstName"
                  value={form.firstName}
                  onChange={(e) => handleChange("firstName", e.target.value)}
                  placeholder="Мария"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Фамилия *</Label>
                <Input
                  id="lastName"
                  value={form.lastName}
                  onChange={(e) => handleChange("lastName", e.target.value)}
                  placeholder="Иванова"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Телефон</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                  placeholder="+972 50 000 0000"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="age">Возраст</Label>
                <Input
                  id="age"
                  type="number"
                  min={1}
                  max={120}
                  value={form.age}
                  onChange={(e) => handleChange("age", e.target.value)}
                  placeholder="25"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="country">Страна</Label>
              <Input
                id="country"
                value={form.country}
                onChange={(e) => handleChange("country", e.target.value)}
                placeholder="Россия, Израиль, США..."
              />
            </div>
          </CardContent>
        </Card>

        {/* Account */}
        <Card>
          <CardHeader>
            <CardTitle className="text-body">Аккаунт</CardTitle>
            <CardDescription>Данные для входа в личный кабинет</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => handleChange("email", e.target.value)}
                placeholder="student@example.com"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Временный пароль *</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => handleChange("password", e.target.value)}
                  placeholder="Минимум 8 символов"
                  required
                  minLength={8}
                />
                <Button aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="absolute end-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
              <p className="text-label text-muted-foreground">
                Сообщите ученику этот пароль. Они смогут изменить его в настройках.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Level */}
        <Card>
          <CardHeader>
            <CardTitle className="text-body">Начальный уровень</CardTitle>
            <CardDescription>
              Выберите приблизительный уровень или оставьте «A0» для диагностики
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {HEBREW_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => handleChange("currentLevel", level)}
                  className={cn(
                    "p-3 rounded-chip border-2 text-small font-medium transition-all",
                    form.currentLevel === level
                      ? `${levelColors[level]} border-current`
                      : "border-transparent bg-muted/50 hover:bg-muted"
                  )}
                >
                  {getLevelLabel(level)}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Goals */}
        <Card>
          <CardHeader>
            <CardTitle className="text-body">Цели обучения</CardTitle>
          </CardHeader>
          <CardContent>
            <textarea
              className="w-full min-h-[100px] p-3 rounded-chip border bg-background text-small resize-none focus:outline-none focus:ring-1 focus:ring-ring"
              value={form.goals}
              onChange={(e) => handleChange("goals", e.target.value)}
              placeholder="Например: хочу читать на иврите, подготовиться к YAEL, переехать в Израиль..."
            />
          </CardContent>
        </Card>

        {/* Minor */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <input
                id="isMinor"
                type="checkbox"
                className="mt-1 h-4 w-4 rounded border"
                checked={form.isMinor}
                onChange={(e) => handleChange("isMinor", e.target.checked)}
              />
              <div className="space-y-1">
                <Label htmlFor="isMinor" className="cursor-pointer">
                  Несовершеннолетний ученик
                </Label>
                <p className="text-label text-muted-foreground">
                  Для учеников до 18 лет требуется контактная информация родителя/опекуна
                </p>
              </div>
            </div>
            {form.isMinor && (
              <div className="mt-4 space-y-3 ps-7">
                <div className="space-y-2">
                  <Label>Имя родителя/опекуна</Label>
                  <Input
                    value={form.guardianName}
                    onChange={(e) => handleChange("guardianName", e.target.value)}
                    placeholder="Имя родителя"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Контакт родителя/опекуна</Label>
                  <Input
                    value={form.guardianContact}
                    onChange={(e) => handleChange("guardianContact", e.target.value)}
                    placeholder="Телефон или email"
                  />
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex gap-3 justify-end">
          <Button asChild variant="outline">
            <Link href="/teacher/students">Отмена</Link>
          </Button>
          <Button type="submit" loading={loading}>
            Создать ученика
          </Button>
        </div>
      </form>
    </div>
  );
}
