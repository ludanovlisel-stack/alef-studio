"use client";

import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useRef } from "react";

interface LessonsSearchProps {
  defaultValue: string;
  tab: string;
}

export function LessonsSearch({ defaultValue, tab }: LessonsSearchProps) {
  const router = useRouter();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleChange(value: string) {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      const params = new URLSearchParams();
      if (tab && tab !== "all") params.set("tab", tab);
      if (value) params.set("q", value);
      router.push(`/teacher/lessons?${params.toString()}`);
    }, 350);
  }

  return (
    <div className="relative">
      <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <input
        type="search"
        defaultValue={defaultValue}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Поиск по названию..."
        className="w-full ps-10 pe-4 py-2.5 rounded-card border bg-white text-small placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-violet-200"
      />
    </div>
  );
}
