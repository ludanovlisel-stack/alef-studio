"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import Link from "next/link";
import { MessageCircle, Send } from "lucide-react";

/** How a person without an account reaches the teacher: her messengers from the profile, and the request form */
export interface TeacherContacts { whatsapp: string | null; telegram: string | null }

const HELLO = "Здравствуйте! Я хочу заниматься ивритом, но у меня нет аккаунта на сайте.";

export function LoginForm({ contacts }: { contacts: TeacherContacts }) {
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
        toast.error("Неверный email или пароль");
      } else {
        const res = await fetch("/api/auth/session");
        const session = await res.json();
        if (session?.user?.role === "TEACHER") {
          router.push("/teacher");
        } else {
          router.push("/student");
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
    <div className="min-h-screen flex items-center justify-center bg-shell-outer p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo */}
        <div className="text-center">
          <div className="inline-flex items-center gap-3 mb-2">
            <span className="text-4xl font-bold text-violet-600">א</span>
            <div className="text-left">
              <div className="font-bold text-xl tracking-tight">Алеф</div>
              <div className="text-sm text-muted-foreground">Студия иврита</div>
            </div>
          </div>
          <p className="text-muted-foreground text-sm mt-2">
            סטודיו לעברית · Студия иврита
          </p>
        </div>

        <Card className="rounded-[28px] border-[1.5px] border-white bg-shell shadow-[var(--ds-shell-shadow)]">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl">Добро пожаловать</CardTitle>
            <CardDescription>
              Войдите в свой личный кабинет
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="ваш@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="h-11"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Пароль</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  className="h-11"
                />
              </div>
              <Button
                type="submit"
                className="w-full h-11"
                loading={loading}
              >
                Войти
              </Button>
            </form>

            <div className="mt-4 p-4 rounded-lg bg-violet-50 dark:bg-violet-950/20 border border-violet-100 dark:border-violet-900">
              <p className="text-sm text-center text-muted-foreground">
                Нет аккаунта? Обратитесь к преподавателю:
              </p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {contacts.whatsapp && (
                  <a href={`https://wa.me/${contacts.whatsapp}?text=${encodeURIComponent(HELLO)}`} target="_blank" rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-violet-600 px-4 text-sm font-medium text-white hover:bg-violet-700">
                    <MessageCircle className="h-4 w-4" /> Написать в WhatsApp
                  </a>
                )}
                {contacts.telegram && (
                  <a href={`https://t.me/${contacts.telegram}`} target="_blank" rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-full bg-violet-600 px-4 text-sm font-medium text-white hover:bg-violet-700">
                    <Send className="h-4 w-4" /> Написать в Telegram
                  </a>
                )}
                <Link href="/#contact"
                  className="inline-flex h-10 items-center rounded-full border border-violet-300 bg-white/70 px-4 text-sm font-medium text-violet-700 hover:bg-white dark:bg-transparent dark:text-violet-300">
                  Оставить заявку
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Платформа для изучения иврита с индивидуальным подходом
        </p>
      </div>
    </div>
  );
}
