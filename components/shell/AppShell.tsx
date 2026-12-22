"use client";

import { Award, BookOpen, Brain, CalendarDays, FlaskConical, House, ScanLine, Settings } from "lucide-react";
import { useLang } from "@/components/providers/LangProvider";
import { Frame } from "./Frame";

export function AppShell({ children, userName = "", guest = false }: { children: React.ReactNode; userName?: string; guest?: boolean }) {
  const { t, lang, setLang } = useLang();
  return (
    <Frame
      home="/app"
      main={[
        { href: "/app", label: t("Home", "होम"), icon: House, exact: true },
        { href: "/app/subjects", label: t("Subjects", "विषय"), icon: BookOpen },
        { href: "/app/planner", label: t("Planner", "योजना"), icon: CalendarDays },
        { href: "/app/medals", label: t("Medals", "पदक"), icon: Award },
        { href: "/app/memory", label: t("Memory", "याददाश्त"), icon: Brain },
      ]}
      action={{ href: "/app/xray", label: t("Mistake X-ray", "गलती एक्स-रे"), icon: ScanLine }}
      more={[
        { href: "/app/settings", label: t("Settings", "सेटिंग्स"), icon: Settings },
        { href: "/app/pilot", label: t("Pilot study", "पायलट अध्ययन"), icon: FlaskConical },
      ]}
      account={{ href: "/app/account", name: userName || t("Student", "छात्र"), line: guest ? t("Save your work", "अपना काम सहेजें") : t("Account", "खाता") }}
      extra={
        <button className="chip min-h-11 min-w-11 shrink-0 justify-center bg-white/10 text-white" onClick={() => setLang(lang === "en" ? "hi" : "en")} aria-label={t("Switch to Hindi", "अंग्रेज़ी में बदलें")}>
          {lang === "en" ? "हिंदी" : "English"}
        </button>
      }
    >
      <div className="mx-auto max-w-[1360px]">{children}</div>
    </Frame>
  );
}

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 px-4 pb-6 pt-7 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="text-[clamp(30px,3.4vw,42px)] font-bold">{title}</h1>
        {sub && <p className="mt-2 text-muted text-[1.05rem]">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
