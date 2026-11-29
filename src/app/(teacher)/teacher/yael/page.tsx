export const dynamic = "force-dynamic"

import { ExternalLink, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export const metadata = { title: "YAEL / YAELNET" };

export default function YaelPage() {
  return (
    <div className="p-5 max-w-2xl mx-auto space-y-6 pb-10">
      <div className="pt-1">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          YAEL / YAELNET
        </h1>
      </div>

      {/* Trainer card */}
      <div className="bg-white border rounded-2xl p-6 shadow-sm space-y-4">
        <h2 className="text-xl font-bold">Тренажёр YAEL / YAELNET</h2>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Авторский мини-тест. 6 вопросов и письменное задание на 12 минут.
          Попытка сохраняется в браузере.
        </p>

        <div className="space-y-2">
          <a
            href="https://www.nite.org.il/he/languages/yael/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm text-violet-600 hover:text-violet-700 font-medium transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Официальные образцы NITE
          </a>
          <a
            href="https://www.nite.org.il/he/languages/yaelnet/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm text-violet-600 hover:text-violet-700 font-medium transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Инструкция YAELNET
          </a>
        </div>

        <Button className="bg-gray-900 hover:bg-gray-800 text-white rounded-xl font-semibold mt-2">
          <Play className="h-4 w-4" />
          Начать тренировку
        </Button>
      </div>

      {/* Info block */}
      <div className="bg-amber-50 border border-amber-100 rounded-2xl p-5 space-y-2">
        <h3 className="font-semibold text-amber-900 text-sm">О тесте YAEL</h3>
        <p className="text-sm text-amber-800 leading-relaxed">
          YAEL — языковой экзамен по ивриту для репатриантов уровня YAEL (соответствует B1–B2).
          YAELNET — его онлайн-версия. Тест проверяет чтение, аудирование и письмо.
        </p>
      </div>
    </div>
  );
}
