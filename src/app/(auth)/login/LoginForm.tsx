"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import Link from "next/link";
import { ArrowLeft, ArrowRight, MessageCircle, Send } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { SceneBackdrop } from "@/components/brand/SceneBackdrop";
import { FoxCompanion } from "@/components/brand/FoxCompanion";

/** How a person without an account reaches the teacher: her messengers from the profile, and the request form */
export interface TeacherContacts { whatsapp: string | null; telegram: string | null }

const HELLO = "Здравствуйте! Я хочу заниматься ивритом, но у меня нет аккаунта на сайте.";

/** `next`: where a student returns after signing in (only the payment page, checked by the page) */
export function LoginForm({ contacts, next }: { contacts: TeacherContacts; next?: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password: password.trim(),
        redirect: false,
      });

      if (result?.error) {
        toast.error(result.code === "too_many"
          ? "Слишком много неудачных попыток. Подождите 15 минут или восстановите пароль."
          : "Неверный email или пароль");
      } else {
        const res = await fetch("/api/auth/session");
        const session = await res.json();
        if (session?.user?.role === "TEACHER") {
          router.push("/teacher");
        } else {
          router.push(next || "/student");
        }
        router.refresh();
      }
    } catch {
      toast.error("Произошла ошибка. Попробуйте снова.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col">
      <SceneBackdrop variant="app" />

      <header className="flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <Logo />
        <Link href="/" className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm">
          <ArrowLeft className="h-4 w-4 rtl:-scale-x-100" /> На главную
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-10 lg:justify-start lg:ps-[9vw]">
        <div className="lx-reveal w-full max-w-[440px]">
          <section className="lx-glass lx-rim p-6 sm:p-8" aria-labelledby="login-title">
            <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-lx-sand">Личный кабинет</p>
            <h1 id="login-title" className="mt-2 text-[40px] text-lx-text">Добро пожаловать</h1>
            <p className="mt-1 text-[15px] text-lx-muted">Войдите, чтобы продолжить свой маршрут в иврите</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-lx-cream">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="ваш@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="h-12 text-[15px]"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-lx-cream">Пароль</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="h-12 text-[15px]"
                />
                <div className="text-end">
                  <Link href="/forgot-password" className="text-sm text-lx-muted underline-offset-4 hover:text-lx-sand hover:underline">
                    Забыли пароль?
                  </Link>
                </div>
              </div>
              <Button type="submit" size="xl" className="w-full" loading={loading} paw>
                Войти <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
              </Button>
            </form>

            <div className="mt-6 border-t border-lx-cream/14 pt-5">
              <p className="text-center text-sm text-lx-muted">Нет аккаунта? Обратитесь к преподавателю:</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {contacts.whatsapp && (
                  <a href={`https://wa.me/${contacts.whatsapp}?text=${encodeURIComponent(HELLO)}`} target="_blank" rel="noopener noreferrer"
                    className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium">
                    <MessageCircle className="h-4 w-4 text-lx-sand" /> Написать в WhatsApp
                  </a>
                )}
                {contacts.telegram && (
                  <a href={`https://t.me/${contacts.telegram}`} target="_blank" rel="noopener noreferrer"
                    className="lx-btn-ghost inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium">
                    <Send className="h-4 w-4 text-lx-sand" /> Написать в Telegram
                  </a>
                )}
                <Link href="/#contact"
                  className="lx-btn-ghost inline-flex h-11 items-center rounded-full px-4 text-sm font-medium">
                  Оставить заявку
                </Link>
              </div>
            </div>
          </section>

          <p className="mt-5 text-center text-xs text-lx-muted/80">
            LexIvrit · студия иврита · <span lang="he" dir="rtl">סטודיו לעברית</span>
          </p>
        </div>
      </main>

      <FoxCompanion width={340} priority className="pointer-events-auto fixed bottom-4 end-4 hidden md:block xl:end-[6vw]" />
    </div>
  );
}
