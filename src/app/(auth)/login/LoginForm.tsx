"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, fieldHintId } from "@/components/ui/field";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Eye, EyeOff, MessageCircle, Send } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { SceneBackdrop } from "@/components/brand/SceneBackdrop";
import { FoxCompanion } from "@/components/brand/FoxCompanion";
import { EmberSlot } from "@/components/ember/EmberSlot";

/** How a person without an account reaches the teacher: her messengers from the profile, and the request form */
export interface TeacherContacts { whatsapp: string | null; telegram: string | null }

const HELLO = "Здравствуйте! Я хочу заниматься ивритом, но у меня нет аккаунта на сайте.";

/** `next`: where a student returns after signing in (only the payment page, checked by the page) */
export function LoginForm({ contacts, next }: { contacts: TeacherContacts; next?: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Shown under the password field (and read out), cleared as soon as the person edits either field
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password: password.trim(),
        redirect: false,
      });

      if (result?.error) {
        setError(result.code === "too_many"
          ? "Слишком много неудачных попыток. Подождите 15 минут или восстановите пароль."
          : "Неверный email или пароль. Проверьте раскладку и Caps Lock.");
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
      setError("Не получилось связаться с сайтом. Проверьте интернет и попробуйте снова.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col">
      <SceneBackdrop variant="app" />

      <header className="flex items-center justify-between px-4 py-4 sm:px-8 sm:py-6">
        <Logo />
        <Link href="/" className={buttonVariants({ variant: "outline", className: "px-4 font-medium" })}>
          <ArrowLeft className="rtl:-scale-x-100" /> На главную
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 pb-10 lg:justify-start lg:ps-[9vw]">
        <div className="lx-reveal w-full max-w-[440px]">
          <section className="lx-glass lx-rim p-6 sm:p-8" aria-labelledby="login-title">
            <p className="text-label font-semibold uppercase tracking-[0.32em] text-lx-sand">Личный кабинет</p>
            <h1 id="login-title" className="mt-2 text-h2 leading-tight text-lx-text sm:text-h1">Добро пожаловать</h1>
            <p className="mt-2 text-body text-lx-muted">Войдите, чтобы продолжить свой маршрут в иврите</p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <Field label="Email" htmlFor="email">
                <Input
                  id="email"
                  type="email"
                  placeholder="ваш@email.com"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(null); }}
                  required
                  autoComplete="email"
                  aria-invalid={!!error || undefined}
                  className="h-12 text-body"
                />
              </Field>
              <Field label="Пароль" htmlFor="password" error={error}>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(null); }}
                    required
                    autoComplete="current-password"
                    aria-invalid={!!error || undefined}
                    aria-describedby={error ? fieldHintId("password") : undefined}
                    className="h-12 pe-12 text-body"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                    aria-pressed={showPassword}
                    className="ds-press absolute end-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-ink-3 hover:bg-lx-cream/8 hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-[18px] w-[18px]" aria-hidden="true" /> : <Eye className="h-[18px] w-[18px]" aria-hidden="true" />}
                  </button>
                </div>
              </Field>
              <div className="-mt-1 text-end">
                <Link href="/forgot-password" className="text-small text-lx-muted underline-offset-4 hover:text-lx-sand hover:underline">
                  Забыли пароль?
                </Link>
              </div>
              <Button type="submit" size="xl" className="w-full" loading={loading} paw>
                Войти <ArrowRight className="rtl:-scale-x-100" />
              </Button>
            </form>

            <div className="mt-6 border-t border-lx-cream/14 pt-5">
              <p className="text-center text-small text-lx-muted">Нет аккаунта? Обратитесь к преподавателю:</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {contacts.whatsapp && (
                  <a href={`https://wa.me/${contacts.whatsapp}?text=${encodeURIComponent(HELLO)}`} target="_blank" rel="noopener noreferrer"
                    className={buttonVariants({ variant: "outline", className: "px-4 font-medium" })}>
                    <MessageCircle className="text-lx-sand" /> Написать в WhatsApp
                  </a>
                )}
                {contacts.telegram && (
                  <a href={`https://t.me/${contacts.telegram}`} target="_blank" rel="noopener noreferrer"
                    className={buttonVariants({ variant: "outline", className: "px-4 font-medium" })}>
                    <Send className="text-lx-sand" /> Написать в Telegram
                  </a>
                )}
                <Link href="/#contact"
                  className={buttonVariants({ variant: "outline", className: "px-4 font-medium" })}>
                  Оставить заявку
                </Link>
              </div>
            </div>
          </section>

          <p className="mt-5 text-center text-label text-lx-muted">
            LexIvrit · студия иврита · <span lang="he" dir="rtl">סטודיו לעברית</span>
          </p>
        </div>
      </main>

      {/* Little Ember meets the student at the door (3D where the teacher keeps her on; the drawn fox otherwise) */}
      <EmberSlot
        section="welcome"
        label="Лисичка Little Ember встречает вас"
        className="pointer-events-auto fixed bottom-4 end-4 hidden md:flex xl:end-[6vw]"
        fallback={<FoxCompanion width={340} priority />}
      />
    </div>
  );
}
