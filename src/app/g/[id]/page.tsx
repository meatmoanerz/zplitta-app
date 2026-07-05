"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getMembership } from "@/lib/storage";
import type { GroupData } from "@/lib/types";

export default function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [data, setData] = useState<GroupData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [copied, setCopied] = useState(false);

  const membership = useMemo(
    () => (typeof window !== "undefined" ? getMembership(id) : undefined),
    [id]
  );

  const load = useCallback(async () => {
    if (!membership) return;
    const res = await fetch(`/api/groups/${id}`, {
      headers: { "x-member-token": membership.memberToken },
      cache: "no-store",
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "Kunde inte hämta gruppen.");
      return;
    }
    setData(json);
  }, [id, membership]);

  useEffect(() => {
    if (!membership) {
      router.replace("/");
      return;
    }
    load();
  }, [membership, router, load]);

  if (!membership) return null;
  if (error) {
    return (
      <main className="mx-auto max-w-md px-5 py-12">
        <div className="neo p-6 text-center">
          <p className="text-blush">{error}</p>
          <button
            onClick={() => router.push("/")}
            className="neo-pill neo-press mt-5 bg-sage px-6 py-3 font-display font-bold text-white"
          >
            Till startsidan
          </button>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-5 py-12">
        <div className="neo h-52 animate-pulse" />
        <div className="neo h-28 animate-pulse" />
        <div className="neo h-40 animate-pulse" />
      </main>
    );
  }

  const nameOf = (mid: string) =>
    data.members.find((m) => m.id === mid)?.name ?? "Okänd";
  const kr = (n: number) =>
    n.toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const initial = (name: string) => name.trim().charAt(0).toUpperCase();

  async function copyCode() {
    await navigator.clipboard.writeText(data!.group.invite_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function settle(from: string, to: string, amount: number) {
    const res = await fetch("/api/settlements", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-member-token": membership!.memberToken,
      },
      body: JSON.stringify({ from_member: from, to_member: to, amount }),
    });
    if (res.ok) load();
  }

  async function deleteExpense(eid: string) {
    if (!confirm("Ta bort utgiften?")) return;
    const res = await fetch(`/api/expenses/${eid}`, {
      method: "DELETE",
      headers: { "x-member-token": membership!.memberToken },
    });
    if (res.ok) load();
  }

  async function deleteSettlement(sid: string) {
    if (!confirm("Ta bort betalningen?")) return;
    const res = await fetch(`/api/settlements/${sid}`, {
      method: "DELETE",
      headers: { "x-member-token": membership!.memberToken },
    });
    if (res.ok) load();
  }

  const myBalance = data.balances[data.me.id] ?? 0;
  const positive = myBalance > 0.005;
  const negative = myBalance < -0.005;

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pb-32 pt-8">
      {/* Toppbar */}
      <header className="mb-8">
        <div className="mb-5 flex items-center justify-between">
          <button
            onClick={() => router.push("/")}
            aria-label="Alla grupper"
            className="neo-sm neo-press flex h-11 w-11 items-center justify-center rounded-full text-lg text-ink"
          >
            ←
          </button>
          <button
            onClick={copyCode}
            className="neo-sm neo-press rounded-full px-5 py-2.5 font-mono text-sm font-semibold tracking-[0.25em] text-sage"
            title="Kopiera inbjudningskod"
          >
            {copied ? "Kopierad ✓" : data.group.invite_code}
          </button>
        </div>
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          {data.group.name}
        </h1>
        <p className="mt-1 text-sm text-muted">
          Du är <span className="font-semibold text-ink">{data.me.name}</span> · dela
          koden så kan andra gå med
        </p>
      </header>

      {/* Saldo-hjulet */}
      <section className="mb-8 flex flex-col items-center">
        <div
          className="neo flex h-56 w-56 flex-col items-center justify-center rounded-full text-center"
          style={{
            boxShadow: `8px 8px 20px rgba(166,154,134,.32), -8px -8px 20px rgba(255,255,255,.85), inset 0 0 0 10px ${
              positive ? "var(--color-sage-soft)" : negative ? "var(--color-blush-soft)" : "var(--color-well)"
            }`,
          }}
        >
          <p className="text-sm text-muted">Ditt saldo</p>
          <p
            className={`tnum font-display text-4xl font-extrabold ${
              positive ? "text-sage" : negative ? "text-blush" : "text-ink"
            }`}
          >
            {positive ? "+" : ""}
            {kr(myBalance)}
          </p>
          <p className="mt-1 text-sm font-medium text-muted">
            {positive
              ? "Du ska få pengar"
              : negative
                ? "Du är skyldig"
                : "Du är kvitt"}
          </p>
        </div>
      </section>

      {/* Gör upp */}
      <section className="mb-8">
        <h2 className="mb-3 px-1 font-display text-lg font-bold">Gör upp</h2>
        {data.suggested.length === 0 ? (
          <div className="neo px-5 py-5 text-center text-sm text-muted">
            Alla är kvitt 🎉
          </div>
        ) : (
          <ul className="space-y-3">
            {data.suggested.map((t, i) => (
              <li key={i} className="neo flex items-center gap-4 px-5 py-4">
                <div className="flex -space-x-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blush-soft font-display font-bold text-blush ring-2 ring-raised">
                    {initial(nameOf(t.from_member))}
                  </span>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sage-soft font-display font-bold text-sage ring-2 ring-raised">
                    {initial(nameOf(t.to_member))}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">{nameOf(t.from_member)}</span>
                    {" → "}
                    <span className="font-semibold">{nameOf(t.to_member)}</span>
                  </p>
                  <p className="tnum font-display text-lg font-bold">
                    {kr(t.amount)} {data.group.currency}
                  </p>
                </div>
                <button
                  onClick={() => settle(t.from_member, t.to_member, t.amount)}
                  className="neo-pill neo-press shrink-0 bg-sage px-4 py-2.5 text-sm font-bold text-white hover:bg-sage-deep"
                >
                  Betald
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Saldon */}
      <section className="mb-8">
        <h2 className="mb-3 px-1 font-display text-lg font-bold">Saldon</h2>
        <div className="neo overflow-hidden">
          {data.members
            .filter((m) => m.is_active)
            .map((m, i, arr) => {
              const b = data.balances[m.id] ?? 0;
              const pos = b > 0.005;
              const neg = b < -0.005;
              return (
                <div
                  key={m.id}
                  className={`flex items-center gap-3 px-5 py-4 ${
                    i < arr.length - 1 ? "border-b border-line/60" : ""
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-full font-display font-bold ${
                      pos
                        ? "bg-sage-soft text-sage"
                        : neg
                          ? "bg-blush-soft text-blush"
                          : "bg-well text-muted"
                    }`}
                  >
                    {initial(m.name)}
                  </span>
                  <span className="flex-1 font-medium">
                    {m.name}
                    {m.id === data.me.id && (
                      <span className="ml-1.5 text-xs text-muted">(du)</span>
                    )}
                  </span>
                  <span
                    className={`tnum font-display font-bold ${
                      pos ? "text-sage" : neg ? "text-blush" : "text-muted"
                    }`}
                  >
                    {b > 0 ? "+" : ""}
                    {kr(b)}
                  </span>
                </div>
              );
            })}
        </div>
      </section>

      {/* Ny utgift */}
      {showAdd && (
        <section className="mb-8">
          <AddExpense
            data={data}
            token={membership.memberToken}
            onDone={() => {
              setShowAdd(false);
              load();
            }}
            onCancel={() => setShowAdd(false)}
          />
        </section>
      )}

      {/* Utgifter */}
      <section className="mb-8">
        <h2 className="mb-3 px-1 font-display text-lg font-bold">Utgifter</h2>
        {data.expenses.length === 0 ? (
          <div className="neo px-5 py-6 text-center text-sm text-muted">
            Inga utgifter ännu — tryck på + för att lägga till den första.
          </div>
        ) : (
          <ul className="space-y-3">
            {data.expenses.map((e) => (
              <li key={e.id} className="neo px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-bold">
                      {e.description}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {e.date} · {nameOf(e.paid_by)} betalade
                    </p>
                    <p className="mt-1.5 text-xs text-muted">
                      {e.shares
                        .map((s) => `${nameOf(s.member_id)} ${kr(s.share_amount)}`)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tnum font-display text-lg font-extrabold">
                      {kr(e.amount)}
                    </p>
                    <button
                      onClick={() => deleteExpense(e.id)}
                      className="mt-1 text-xs text-muted underline underline-offset-2 hover:text-blush"
                    >
                      Ta bort
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Betalningar */}
      {data.settlements.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 px-1 font-display text-lg font-bold">Betalningar</h2>
          <ul className="space-y-3">
            {data.settlements.map((s) => (
              <li key={s.id} className="neo flex items-center gap-3 px-5 py-4 text-sm">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mint/40 text-base">
                  ✓
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">
                    <span className="font-semibold">{nameOf(s.from_member)}</span>
                    {" betalade "}
                    <span className="font-semibold">{nameOf(s.to_member)}</span>
                  </span>
                  <span className="text-muted">{s.date}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="tnum block font-display font-bold">
                    {kr(s.amount)}
                  </span>
                  <button
                    onClick={() => deleteSettlement(s.id)}
                    className="text-xs text-muted underline underline-offset-2 hover:text-blush"
                  >
                    Ta bort
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Flytande + knapp */}
      {!showAdd && (
        <button
          onClick={() => {
            setShowAdd(true);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          aria-label="Ny utgift"
          className="neo-pill neo-press fixed bottom-6 left-1/2 flex h-16 -translate-x-1/2 items-center gap-2 bg-sage px-8 font-display text-lg font-bold text-white hover:bg-sage-deep"
        >
          <span className="text-2xl leading-none">+</span> Ny utgift
        </button>
      )}
    </main>
  );
}

function AddExpense({
  data,
  token,
  onDone,
  onCancel,
}: {
  data: GroupData;
  token: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const active = data.members.filter((m) => m.is_active);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState(data.me.id);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [included, setIncluded] = useState<Set<string>>(
    new Set(active.map((m) => m.id))
  );
  const [customMode, setCustomMode] = useState(false);
  const [custom, setCustom] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = Math.round(Number(amount.replace(",", ".")) * 100) / 100;

  function toggle(mid: string) {
    const next = new Set(included);
    if (next.has(mid)) next.delete(mid);
    else next.add(mid);
    setIncluded(next);
  }

  function equalShares(): { member_id: string; share_amount: number }[] {
    const ids = Array.from(included);
    const per = Math.floor((total / ids.length) * 100) / 100;
    const shares = ids.map((mid) => ({ member_id: mid, share_amount: per }));
    const diff = Math.round((total - per * ids.length) * 100) / 100;
    if (shares.length > 0) shares[0].share_amount = Math.round((per + diff) * 100) / 100;
    return shares;
  }

  function customShares(): { member_id: string; share_amount: number }[] {
    return Array.from(included).map((mid) => ({
      member_id: mid,
      share_amount: Math.round(Number((custom[mid] ?? "0").replace(",", ".")) * 100) / 100,
    }));
  }

  const customSum = customMode
    ? Math.round(customShares().reduce((a, s) => a + (s.share_amount || 0), 0) * 100) / 100
    : 0;

  async function submit() {
    setError(null);
    if (!description.trim()) return setError("Skriv vad utgiften gäller.");
    if (!Number.isFinite(total) || total <= 0) return setError("Ange ett belopp större än 0.");
    if (included.size === 0) return setError("Välj minst en person.");
    const shares = customMode ? customShares() : equalShares();
    setBusy(true);
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-member-token": token },
      body: JSON.stringify({
        description: description.trim(),
        amount: total,
        paid_by: paidBy,
        date,
        shares,
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) return setError(json.error ?? "Något gick fel.");
    onDone();
  }

  const inputCls =
    "neo-inset w-full px-5 py-4 text-base text-ink placeholder:text-muted outline-none focus:ring-2 focus:ring-sage/40";

  return (
    <div className="neo p-6">
      <h3 className="mb-5 font-display text-2xl font-bold">Ny utgift</h3>
      <div className="space-y-4">
        <input
          className={inputCls}
          placeholder="Vad gäller det? T.ex. Middag"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="flex gap-3">
          <input
            className={`${inputCls} tnum flex-1`}
            placeholder="Belopp"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <input
            type="date"
            className={`${inputCls} w-auto`}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <label className="block px-1 text-sm font-medium text-muted">
          Vem betalade?
          <select
            className={`${inputCls} mt-1.5`}
            value={paidBy}
            onChange={(e) => setPaidBy(e.target.value)}
          >
            {active.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>

        <div>
          <div className="mb-2.5 flex items-center justify-between px-1">
            <span className="text-sm font-medium text-muted">Dela mellan</span>
            <button
              onClick={() => setCustomMode(!customMode)}
              className="text-sm font-bold text-sage underline underline-offset-2"
            >
              {customMode ? "Dela lika istället" : "Egna belopp"}
            </button>
          </div>
          <div className="neo-inset space-y-1 p-3">
            {active.map((m) => (
              <label
                key={m.id}
                className={`neo-press flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition ${
                  included.has(m.id) ? "bg-raised" : "opacity-55"
                }`}
              >
                <input
                  type="checkbox"
                  checked={included.has(m.id)}
                  onChange={() => toggle(m.id)}
                  className="h-5 w-5 accent-sage"
                />
                <span className="flex-1 font-medium">{m.name}</span>
                {customMode && included.has(m.id) && (
                  <input
                    className="tnum w-24 rounded-lg bg-well px-3 py-2 text-right text-sm outline-none focus:ring-2 focus:ring-sage/40"
                    placeholder="0,00"
                    inputMode="decimal"
                    value={custom[m.id] ?? ""}
                    onChange={(e) => setCustom({ ...custom, [m.id]: e.target.value })}
                    onClick={(e) => e.preventDefault()}
                  />
                )}
              </label>
            ))}
          </div>
          {customMode && (
            <p
              className={`tnum mt-2 px-1 text-right text-sm font-medium ${
                Math.abs(customSum - (total || 0)) > 0.02 ? "text-blush" : "text-sage"
              }`}
            >
              Summa andelar: {customSum.toLocaleString("sv-SE", { minimumFractionDigits: 2 })}
              {Number.isFinite(total) && total > 0
                ? ` / ${total.toLocaleString("sv-SE", { minimumFractionDigits: 2 })}`
                : ""}
            </p>
          )}
        </div>

        {error && <p className="px-1 text-sm text-blush">{error}</p>}

        <div className="flex gap-3 pt-2">
          <button
            onClick={submit}
            disabled={busy}
            className="neo-pill neo-press flex-1 bg-sage px-5 py-4 font-display font-bold text-white hover:bg-sage-deep disabled:opacity-50"
          >
            {busy ? "Sparar…" : "Spara utgift"}
          </button>
          <button
            onClick={onCancel}
            className="neo-pill neo-press bg-raised px-6 py-4 font-semibold text-muted"
          >
            Avbryt
          </button>
        </div>
      </div>
    </div>
  );
}
