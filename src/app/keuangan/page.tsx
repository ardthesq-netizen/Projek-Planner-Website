"use client";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Plus, Scale, Wallet } from "lucide-react";
import { Bar, Button, DeleteButton, EmptyState, ErrorState, Field, IconButton, Modal, PageHeader, Section, Segmented, SkeletonBlock, cn } from "@/components/ui";
import { addDays, addMonths, fmtMedium, fmtMonth, fmtRupiah, fmtRupiahShort, relativeDay, useToday } from "@/lib/dates";
import { useCollection } from "@/lib/store";
import { COLORS, colorVar } from "@/lib/types";
import type { Transaction } from "@/lib/types";

const EXPENSE_CATS = ["Makan", "Transportasi", "Belanja", "Tagihan", "Tempat tinggal", "Hiburan", "Kesehatan", "Belajar", "Lainnya"];
const INCOME_CATS = ["Gaji", "Lepas", "Bonus", "Investasi", "Hadiah", "Lainnya"];

/** Warna tetap per nama kategori supaya konsisten di daftar dan grafik. */
const CAT_COLOR: Record<string, string> = {
  Makan: "ember",
  Transportasi: "sky",
  Belanja: "amber",
  Tagihan: "indigo",
  "Tempat tinggal": "plum",
  Hiburan: "rose",
  Kesehatan: "teal",
  Belajar: "moss",
  Lainnya: "stone",
  Gaji: "moss",
  Lepas: "teal",
  Bonus: "amber",
  Investasi: "indigo",
  Hadiah: "rose",
};
const catColor = (name: string) => {
  if (CAT_COLOR[name]) return colorVar(CAT_COLOR[name]);
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return colorVar(COLORS[hash % (COLORS.length - 1)]);
};

const groupDigits = (digits: string) => (digits ? new Intl.NumberFormat("id-ID").format(Number(digits)) : "");

function TxForm({ tx, defaultDate, onClose }: { tx: Transaction | null; defaultDate: string; onClose: () => void }) {
  const transactions = useCollection<Transaction>("transactions");
  const [type, setType] = useState<"expense" | "income">(tx?.type ?? "expense");
  const [amount, setAmount] = useState(tx ? String(tx.amount) : "");
  const [category, setCategory] = useState(tx?.category ?? "Makan");
  const [note, setNote] = useState(tx?.note ?? "");
  const [date, setDate] = useState(tx?.date ?? defaultDate);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const cats = type === "expense" ? EXPENSE_CATS : INCOME_CATS;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = Number(amount);
    if (!amount || !Number.isInteger(value) || value < 1) return setError("Isi jumlah lebih dari nol.");
    if (!date) return setError("Pilih tanggal transaksi.");
    setError("");
    setSaving(true);
    const payload = { type, amount: value, category: category.trim() || "Lainnya", note: note.trim(), date };
    const ok = tx ? await transactions.update(tx.id, payload) : (await transactions.create(payload)) !== null;
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Segmented
        full
        label="Jenis transaksi"
        value={type}
        onChange={(v) => {
          setType(v);
          const next = v === "expense" ? EXPENSE_CATS : INCOME_CATS;
          if (!next.includes(category)) setCategory(next[0]);
        }}
        options={[
          { value: "expense", label: "Pengeluaran" },
          { value: "income", label: "Pemasukan" },
        ]}
      />
      <Field label="Jumlah">
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted">Rp</span>
          <input
            autoFocus={!tx}
            className="input num !h-14 !pl-12 font-display !text-2xl"
            inputMode="numeric"
            value={groupDigits(amount)}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 12))}
            placeholder="0"
          />
        </div>
      </Field>
      <div>
        <span className="label">Kategori</span>
        <div className="flex flex-wrap gap-1.5">
          {cats.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] transition",
                category === c ? "border-ink bg-ink text-bg" : "border-line text-muted hover:border-faint hover:text-ink",
              )}
            >
              <span className="size-2 rounded-full" style={{ background: catColor(c) }} />
              {c}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Keterangan">
          <input className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Opsional" />
        </Field>
        <Field label="Tanggal">
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {tx ? (
          <DeleteButton
            onDelete={() => {
              void transactions.remove(tx.id);
              onClose();
            }}
          />
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Menyimpan…" : tx ? "Simpan" : "Catat"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export default function FinancePage() {
  const today = useToday();
  const transactions = useCollection<Transaction>("transactions");
  const [cursor, setCursor] = useState(today);
  const [modal, setModal] = useState<Transaction | "new" | null>(null);

  const month = cursor.slice(0, 7);
  const isCurrent = month === today.slice(0, 7);
  const prevMonth = addMonths(cursor, -1).slice(0, 7);
  const inMonth = transactions.data.filter((t) => t.date.slice(0, 7) === month);
  const sum = (list: Transaction[], type: Transaction["type"]) => list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
  const income = sum(inMonth, "income");
  const expense = sum(inMonth, "expense");
  const balance = income - expense;
  const prevExpense = sum(
    transactions.data.filter((t) => t.date.slice(0, 7) === prevMonth),
    "expense",
  );
  const delta = prevExpense > 0 ? (expense - prevExpense) / prevExpense : null;

  const byCategory = new Map<string, number>();
  for (const t of inMonth) if (t.type === "expense") byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount);
  const categories = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);

  const byDate = new Map<string, Transaction[]>();
  for (const t of [...inMonth].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)) {
    const list = byDate.get(t.date);
    if (list) list.push(t);
    else byDate.set(t.date, [t]);
  }

  const stat = (label: string, value: number, sub: string, icon: ReactNode, color: string) => (
    <div className="card p-4">
      <p className="flex items-center gap-1.5 text-xs text-muted">
        <span className="grid size-6 place-items-center rounded-full [&>svg]:size-3.5" style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, color }}>
          {icon}
        </span>
        {label}
      </p>
      <p className="num mt-2 font-display text-[1.7rem] leading-none break-all" title={fmtRupiah(value)}>
        {Math.abs(value) >= 100_000_000 ? fmtRupiahShort(value) : fmtRupiah(value)}
      </p>
      <p className="mt-1.5 text-xs text-muted">{sub}</p>
    </div>
  );

  return (
    <>
      <PageHeader eyebrow="Keuangan" title={<span className="capitalize">{fmtMonth(cursor)}</span>}>
        <div className="flex items-center gap-1">
          <IconButton label="Bulan sebelumnya" onClick={() => setCursor(addMonths(cursor, -1))} className="border border-line bg-surface">
            <ChevronLeft className="size-5" aria-hidden />
          </IconButton>
          {!isCurrent && (
            <Button onClick={() => setCursor(today)} className="h-10 px-4">
              Bulan ini
            </Button>
          )}
          <IconButton label="Bulan berikutnya" onClick={() => setCursor(addMonths(cursor, 1))} className="border border-line bg-surface">
            <ChevronRight className="size-5" aria-hidden />
          </IconButton>
        </div>
        <Button variant="primary" onClick={() => setModal("new")}>
          <Plus className="size-4" aria-hidden />
          Transaksi
        </Button>
      </PageHeader>

      {transactions.error ? (
        <ErrorState message={transactions.error} onRetry={() => void transactions.reload()} />
      ) : transactions.loading ? (
        <SkeletonBlock rows={5} />
      ) : (
        <div className="space-y-5">
          <div className="stagger grid gap-3 sm:grid-cols-3">
            {stat("Pemasukan", income, `${inMonth.filter((t) => t.type === "income").length} transaksi`, <ArrowDownRight aria-hidden />, "var(--good)")}
            {stat(
              "Pengeluaran",
              expense,
              delta === null
                ? `${inMonth.filter((t) => t.type === "expense").length} transaksi`
                : `${delta >= 0 ? "Naik" : "Turun"} ${Math.abs(Math.round(delta * 100))}% dari bulan lalu`,
              <ArrowUpRight aria-hidden />,
              "var(--accent)",
            )}
            {stat(
              "Selisih",
              balance,
              income > 0 ? (balance >= 0 ? `${Math.round((balance / income) * 100)}% pemasukan tersisa` : "Pengeluaran melebihi pemasukan") : "Belum ada pemasukan",
              <Scale aria-hidden />,
              balance >= 0 ? "var(--c-sky)" : "var(--danger)",
            )}
          </div>

          {inMonth.length === 0 ? (
            <div className="card anim-rise">
              <EmptyState
                icon={<Wallet aria-hidden />}
                title={`Belum ada transaksi di ${fmtMonth(cursor)}`}
                hint="Catat pemasukan dan pengeluaran supaya terlihat ke mana uangmu pergi."
                action={
                  <Button variant="primary" onClick={() => setModal("new")}>
                    <Plus className="size-4" aria-hidden />
                    Catat transaksi
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
              <Section className="anim-rise" title="Transaksi">
                <div className="space-y-4">
                  {[...byDate.entries()].map(([date, list]) => {
                    const net = list.reduce((s, t) => s + (t.type === "income" ? t.amount : -t.amount), 0);
                    return (
                      <div key={date}>
                        <div className="flex items-baseline justify-between gap-3 px-2 pb-1">
                          <h3 className="eyebrow">
                            {date === today || date === addDays(today, -1) ? relativeDay(date, today) : fmtMedium(date)}
                          </h3>
                          <span className="num text-xs text-muted">
                            {net >= 0 ? "+" : "−"}
                            {fmtRupiah(Math.abs(net))}
                          </span>
                        </div>
                        <ul>
                          {list.map((t) => (
                            <li key={t.id}>
                              <button
                                type="button"
                                onClick={() => setModal(t)}
                                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-sunken/60"
                              >
                                <span className="size-2.5 shrink-0 rounded-full" style={{ background: catColor(t.category) }} />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-[0.95rem]">{t.note || t.category}</span>
                                  {t.note && <span className="block text-xs text-muted">{t.category}</span>}
                                </span>
                                <span className={cn("num shrink-0 text-[0.95rem] font-medium", t.type === "income" && "text-good")}>
                                  {t.type === "income" ? "+" : "−"}
                                  {fmtRupiah(t.amount)}
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </Section>

              <Section className="anim-rise" title="Pengeluaran per kategori">
                {categories.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">Belum ada pengeluaran bulan ini.</p>
                ) : (
                  <ul className="space-y-3.5">
                    {categories.map(([name, total]) => (
                      <li key={name}>
                        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="size-2 shrink-0 rounded-full" style={{ background: catColor(name) }} />
                            <span className="truncate">{name}</span>
                          </span>
                          <span className="num shrink-0 text-muted">
                            <span className="text-ink">{fmtRupiah(total)}</span> · {Math.round((total / expense) * 100)}%
                          </span>
                        </div>
                        <Bar value={total / categories[0][1]} color={catColor(name)} />
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </div>
          )}
        </div>
      )}

      <Modal open={modal !== null} onClose={() => setModal(null)} title={modal === "new" || modal === null ? "Transaksi baru" : "Ubah transaksi"}>
        <TxForm tx={modal === "new" ? null : modal} defaultDate={isCurrent ? today : `${month}-01`} onClose={() => setModal(null)} />
      </Modal>
    </>
  );
}
