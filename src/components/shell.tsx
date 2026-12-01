"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  CornerDownLeft,
  Feather,
  ListTodo,
  Menu,
  Moon,
  Pause,
  Play,
  Plus,
  Repeat,
  Search,
  Settings,
  StickyNote,
  Sun,
  Sunrise,
  Target,
  Timer,
  Wallet,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { FocusProvider, MODE_LABEL, fmtClock, useFocus } from "@/components/focus";
import { Toaster, cn } from "@/components/ui";
import { useToday } from "@/lib/dates";
import { createRow, toast, useCollection, useMounted } from "@/lib/store";
import { setTheme, useIsDark } from "@/lib/theme";
import type { Note, Task } from "@/lib/types";

type NavItem = { href: string; label: string; icon: LucideIcon };

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: "Rencana",
    items: [
      { href: "/", label: "Hari Ini", icon: Sunrise },
      { href: "/tugas", label: "Tugas", icon: ListTodo },
      { href: "/kalender", label: "Kalender", icon: CalendarDays },
    ],
  },
  {
    group: "Ritme",
    items: [
      { href: "/kebiasaan", label: "Kebiasaan", icon: Repeat },
      { href: "/fokus", label: "Fokus", icon: Timer },
      { href: "/jurnal", label: "Jurnal", icon: Feather },
    ],
  },
  {
    group: "Simpan",
    items: [
      { href: "/catatan", label: "Catatan", icon: StickyNote },
      { href: "/tujuan", label: "Tujuan", icon: Target },
      { href: "/keuangan", label: "Keuangan", icon: Wallet },
    ],
  },
];

const ALL_NAV: NavItem[] = [...NAV.flatMap((g) => g.items), { href: "/pengaturan", label: "Pengaturan", icon: Settings }];

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2.5 rounded-xl px-2 py-1" aria-label="Teratur, ke halaman Hari Ini">
      <span className="relative grid size-8 place-items-center rounded-[0.7rem] bg-ink">
        <span className="block size-3 rounded-full bg-accent" />
        <span className="absolute bottom-[7px] h-[2px] w-4 rounded-full bg-bg" />
      </span>
      <span className="font-display text-[1.4rem] leading-none tracking-[-0.02em]">Teratur</span>
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const today = useToday();
  const { data: tasks } = useCollection<Task>("tasks");
  const dueCount = tasks.filter((t) => t.status !== "done" && t.dueDate !== null && t.dueDate <= today).length;

  return (
    <nav aria-label="Navigasi utama" className="space-y-5">
      {NAV.map((group) => (
        <div key={group.group}>
          <p className="eyebrow mb-1.5 px-3 text-[0.625rem] text-faint">{group.group}</p>
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[0.9rem] transition",
                      active ? "bg-sunken font-medium text-ink" : "text-muted hover:bg-sunken/60 hover:text-ink",
                    )}
                  >
                    {active && <span className="absolute top-2.5 bottom-2.5 left-0 w-[3px] rounded-full bg-accent" />}
                    <item.icon className="size-[18px]" strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                    <span className="flex-1">{item.label}</span>
                    {item.href === "/tugas" && dueCount > 0 && (
                      <span
                        className="num rounded-full bg-accent px-1.5 text-[11px] leading-[18px] font-semibold text-accent-ink"
                        aria-label={`${dueCount} tugas perlu perhatian`}
                      >
                        {dueCount}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function MiniTimer({ onNavigate }: { onNavigate?: () => void }) {
  const focus = useFocus();
  if (!focus.active) return null;
  return (
    <div className="anim-rise flex items-center gap-2 rounded-2xl border border-line bg-bg p-2 pl-3">
      <Link href="/fokus" onClick={onNavigate} className="min-w-0 flex-1">
        <span className="block text-[11px] text-muted">{MODE_LABEL[focus.mode]}</span>
        <span className="num block font-mono text-lg leading-tight">{fmtClock(focus.remaining)}</span>
      </Link>
      <button
        type="button"
        onClick={focus.running ? focus.pause : focus.start}
        aria-label={focus.running ? "Jeda timer" : "Lanjutkan timer"}
        className="grid size-10 place-items-center rounded-full bg-accent text-accent-ink transition active:scale-95"
      >
        {focus.running ? <Pause className="size-4" aria-hidden /> : <Play className="size-4 translate-x-px" aria-hidden />}
      </button>
    </div>
  );
}

function SidebarBody({ onQuickAdd, onNavigate }: { onQuickAdd: () => void; onNavigate?: () => void }) {
  const pathname = usePathname();
  const dark = useIsDark();
  const mounted = useMounted();
  const isMac = mounted && /Mac|iPhone|iPad/.test(window.navigator.userAgent);
  const settingsActive = pathname.startsWith("/pengaturan");

  return (
    <div className="flex h-full flex-col gap-5 p-4">
      <div className="pt-1">
        <Brand />
      </div>
      <button
        type="button"
        onClick={onQuickAdd}
        className="flex h-11 items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-sm text-muted transition hover:border-faint hover:text-ink"
      >
        <Search className="size-4" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left">Cari, tambah…</span>
        <kbd className="rounded-md border border-line bg-bg px-1.5 py-0.5 font-mono text-[10px] text-muted">
          {isMac ? "⌘K" : "Ctrl K"}
        </kbd>
      </button>
      <div className="-mx-1 flex-1 overflow-y-auto px-1">
        <NavLinks onNavigate={onNavigate} />
      </div>
      <MiniTimer onNavigate={onNavigate} />
      <div className="flex items-center gap-1 border-t border-line pt-3">
        <Link
          href="/pengaturan"
          onClick={onNavigate}
          aria-current={settingsActive ? "page" : undefined}
          className={cn(
            "flex h-10 flex-1 items-center gap-3 rounded-xl px-3 text-[0.9rem] transition",
            settingsActive ? "bg-sunken font-medium text-ink" : "text-muted hover:bg-sunken/60 hover:text-ink",
          )}
        >
          <Settings className="size-[18px]" strokeWidth={1.8} aria-hidden />
          Pengaturan
        </Link>
        <button
          type="button"
          onClick={() => setTheme(dark ? "light" : "dark")}
          aria-label={dark ? "Ganti ke tema terang" : "Ganti ke tema gelap"}
          title={dark ? "Tema terang" : "Tema gelap"}
          className="grid size-10 place-items-center rounded-xl text-muted transition hover:bg-sunken hover:text-ink"
        >
          {dark ? <Sun className="size-[18px]" aria-hidden /> : <Moon className="size-[18px]" aria-hidden />}
        </button>
      </div>
    </div>
  );
}

type Command = { id: string; icon: LucideIcon; label: string; hint?: string; run: () => void | Promise<void> };

function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const today = useToday();
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  const commands = useMemo<Command[]>(() => {
    const text = q.trim();
    const lower = text.toLowerCase();
    const pages: Command[] = ALL_NAV.filter((n) => !text || n.label.toLowerCase().includes(lower)).map((n) => ({
      id: n.href,
      icon: n.icon,
      label: n.label,
      hint: "Buka halaman",
      run: () => router.push(n.href),
    }));
    if (!text) return pages;
    const adds: Command[] = [
      {
        id: "add-task",
        icon: Plus,
        label: `Tambah tugas: “${text}”`,
        hint: "Jatuh tempo hari ini",
        run: async () => {
          const row = await createRow<Task>("tasks", { title: text, dueDate: today });
          if (row) toast.success("Tugas ditambahkan untuk hari ini.");
        },
      },
      {
        id: "add-note",
        icon: StickyNote,
        label: `Simpan catatan: “${text}”`,
        hint: "Masuk ke Catatan",
        run: async () => {
          const row = await createRow<Note>("notes", { title: text });
          if (row) toast.success("Catatan disimpan.");
        },
      },
    ];
    return [...pages, ...adds];
  }, [q, today, router]);

  const active = Math.min(index, commands.length - 1);

  const run = async (cmd: Command | undefined) => {
    if (!cmd || busy) return;
    setBusy(true);
    await cmd.run();
    onClose();
  };

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [active]);

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-4 pt-[12vh]">
      <div className="anim-fade absolute inset-0 bg-black/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cari atau tambah cepat"
        className="anim-pop relative w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_30px_80px_-20px_rgba(0,0,0,0.5)]"
      >
        <div className="flex items-center gap-3 border-b border-line px-5">
          <Search className="size-5 text-muted" aria-hidden />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((active + 1) % commands.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((active - 1 + commands.length) % commands.length);
              } else if (e.key === "Enter") {
                e.preventDefault();
                void run(commands[active]);
              } else if (e.key === "Escape") {
                onClose();
              }
            }}
            placeholder="Ketik tugas baru, catatan, atau nama halaman…"
            aria-label="Cari atau tambah cepat"
            className="h-14 flex-1 bg-transparent text-base outline-none placeholder:text-faint"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid size-9 place-items-center rounded-full text-muted hover:bg-sunken hover:text-ink"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <ul ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
          {commands.map((cmd, i) => (
            <li key={cmd.id}>
              <button
                type="button"
                data-active={i === active}
                onMouseEnter={() => setIndex(i)}
                onClick={() => void run(cmd)}
                className={cn(
                  "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm transition",
                  i === active ? "bg-sunken text-ink" : "text-muted",
                )}
              >
                <cmd.icon className="size-4 shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate text-ink">{cmd.label}</span>
                {cmd.hint && <span className="hidden text-xs text-muted sm:block">{cmd.hint}</span>}
                {i === active && <CornerDownLeft className="size-3.5 text-muted" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat halaman">
      <div className="skeleton h-3 w-24" />
      <div className="skeleton mt-3 h-10 w-72 max-w-full" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="skeleton h-40" />
        <div className="skeleton h-40" />
        <div className="skeleton h-56 sm:col-span-2" />
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const mounted = useMounted();
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawer(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);

  const openPalette = () => {
    setDrawer(false);
    setPalette(true);
  };

  return (
    <FocusProvider>
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[80] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-bg"
      >
        Lompat ke konten
      </a>

      {/* Sidebar desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[15.5rem] border-r border-line bg-bg lg:block">
        <SidebarBody onQuickAdd={openPalette} />
      </aside>

      {/* Bilah atas seluler */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-bg/90 px-2 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={() => setDrawer(true)}
          aria-label="Buka menu"
          aria-expanded={drawer}
          className="grid size-11 place-items-center rounded-full text-ink hover:bg-sunken"
        >
          <Menu className="size-5" aria-hidden />
        </button>
        <Brand />
        <button
          type="button"
          onClick={openPalette}
          aria-label="Cari atau tambah cepat"
          className="grid size-11 place-items-center rounded-full text-ink hover:bg-sunken"
        >
          <Plus className="size-5" aria-hidden />
        </button>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="anim-fade absolute inset-0 bg-black/45" onClick={() => setDrawer(false)} aria-hidden />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="anim-slide absolute inset-y-0 left-0 w-[17rem] max-w-[85vw] border-r border-line bg-bg shadow-2xl"
          >
            <SidebarBody onQuickAdd={openPalette} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <main id="konten" className="lg:pl-[15.5rem]">
        <div key={pathname} className="mx-auto w-full max-w-[72rem] px-4 pt-6 pb-24 sm:px-8 sm:pt-10">
          {mounted ? children : <PageSkeleton />}
        </div>
      </main>

      {palette && <CommandPalette onClose={() => setPalette(false)} />}
      <Toaster />
    </FocusProvider>
  );
}
