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
      <main className="mx-auto max-w-md px-5 py-10">
        <p className="text-rust">{error}</p>
        <button onClick={() => router.push("/")} className="mt-4 text-pine underline">
          Till startsidan
        </button>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="mx-auto max-w-md px-5 py-10 text-muted">Laddar…</main>
    );
  }

  const nameOf = (mid: string) =>
    data.members.find((m) => m.id === mid)?.name ?? "Okänd";
  const kr = (n: number) =>
    n.toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 py-8">
      <header className="mb-6">
        <button onClick={() => router.push("/")} className="mb-3 text-sm text-muted">
          ← Alla grupper
        </button>
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            {data.group.name}
          </h1>
          <button
            onClick={copyCode}
            className="shrink-0 rounded-lg border border-line bg-card px-3 py-2 font-mono text-sm tracking-widest text-pine transition hover:border-pine"
            title="Kopiera inbjudningskod"
          >
            {copied ? "Kopierad!" : data.group.invite_code}
          </button>
        </div>
        <p className="mt-1 text-sm text-muted">
          Du är <span className="font-semibold text-ink">{data.me.name}</span> · dela
          koden så kan andra gå med
        </p>
      </header>

      {/* Mitt saldo */}
      <section className="mb-6 rounded-2xl bg-pine p-5 text-white">
        <p className="text-sm text-white/80">Ditt saldo</p>
        <p className="tnum font-display text-4xl font-extrabold">
          {myBalance > 0 ? "+" : ""}
          {kr(myBalance)} {data.group.currency}
        </p>
        <p className="mt-1 text-sm text-white/80">
          {myBalance > 0.005
            ? "Du ska få pengar"
            : myBalance < -0.005
              ? "Du är skyldig"
              : "Du är kvitt"}
        </p>
      </section>

      {/* Vem är skyldig vem */}
      <section className="mb-6">
        <h2 className="mb-3 font-display text-lg font-bold">Gör upp</h2>
        {data.suggested.length === 0 ? (
          <p className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-muted">
            Alla är kvitt 🎉
          </p>
        ) : (
          <ul className="space-y-2">
            {data.suggested.map((t, i) => (
              <li
                key={i}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-4 py-3"
              >
                <span className="text-sm">
                  <span className="font-semibold">{nameOf(t.from_member)}</span>
                  {" → "}
                  <span className="font-semibold">{nameOf(t.to_member)}</span>
                  <span className="tnum block text-muted">
                    {kr(t.amount)} {data.group.currency}
                  </span>
                </span>
                <button
                  onClick={() => settle(t.from_member, t.to_member, t.amount)}
                  className="shrink-0 rounded-lg bg-pine-soft px-3 py-2 text-sm font-semibold text-pine transition hover:bg-pine hover:text-white"
                >
                  Markera betald
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Saldon per person */}
      <section className="mb-6">
        <h2 className="mb-3 font-display text-lg font-bold">Saldon</h2>
        <ul className="overflow-hidden rounded-xl border border-line bg-card">
          {data.members
            .filter((m) => m.is_active)
            .map((m) => {
              const b = data.balances[m.id] ?? 0;
              return (
                <li
                  key={m.id}
                  className="flex items-center justify-between border-b border-line px-4 py-3 last:border-b-0"
                >
                  <span>{m.name}</span>
                  <span
                    className={`tnum font-semibold ${
                      b > 0.005 ? "text-pine" : b < -0.005 ? "text-rust" : "text-muted"
                    }`}
                  >
                    {b > 0 ? "+" : ""}
                    {kr(b)}
                  </span>
                </li>
              );
            })}
        </ul>
      </section>

      {/* Lägg till utgift */}
      <section className="mb-6">
        {showAdd ? (
          <AddExpense
            data={data}
            token={membership.memberToken}
            onDone={() => {
              setShowAdd(false);
              load();
            }}
            onCancel={() => setShowAdd(false)}
          />
        ) : (
          <button
            onClick={() => setShowAdd(true)}
            className="w-full rounded-xl bg-pine px-4 py-4 font-display text-lg font-bold text-white transition hover:bg-pine-dark"
          >
            + Ny utgift
          </button>
        )}
      </section>

      {/* Utgiftslista */}
      <section className="mb-6">
        <h2 className="mb-3 font-display text-lg font-bold">Utgifter</h2>
        {data.expenses.length === 0 ? (
          <p className="rounded-xl border border-line bg-card px-4 py-3 text-sm text-muted">
            Inga utgifter ännu — lägg till den första!
          </p>
        ) : (
          <ul className="space-y-2">
            {data.expenses.map((e) => (
              <li key={e.id} className="rounded-xl border border-line bg-card px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{e.description}</p>
                    <p className="text-sm text-muted">
                      {e.date} · {nameOf(e.paid_by)} betalade
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {e.shares
                        .map((s) => `${nameOf(s.member_id)} ${kr(s.share_amount)}`)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="tnum font-display text-lg font-bold">
                      {kr(e.amount)}
                    </p>
                    <button
                      onClick={() => deleteExpense(e.id)}
                      className="mt-1 text-xs text-muted underline hover:text-rust"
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
        <section className="mb-10">
          <h2 className="mb-3 font-display text-lg font-bold">Betalningar</h2>
          <ul className="space-y-2">
            {data.settlements.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3 text-sm"
              >
                <span>
                  {nameOf(s.from_member)} betalade {nameOf(s.to_member)}
                  <span className="block text-muted">{s.date}</span>
                </span>
                <span className="text-right">
                  <span className="tnum block font-semibold">{kr(s.amount)}</span>
                  <button
                    onClick={() => deleteSettlement(s.id)}
                    className="text-xs text-muted underline hover:text-rust"
                  >
                    Ta bort
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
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
    // Lägg avrundningsresten på första andelen så summan blir exakt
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
    "w-full rounded-xl border border-line bg-paper px-4 py-3 text-base outline-none focus:border-pine focus:ring-2 focus:ring-pine/20";

  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <h3 className="mb-4 font-display text-xl font-bold">Ny utgift</h3>
      <div className="space-y-3">
        <input
          className={inputCls}
          placeholder="Vad gäller det? T.ex. Middag"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className="flex gap-2">
          <input
            className={`${inputCls} tnum`}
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
        <label className="block text-sm text-muted">
          Vem betalade?
          <select
            className={`${inputCls} mt-1`}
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
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm text-muted">Dela mellan</span>
            <button
              onClick={() => setCustomMode(!customMode)}
              className="text-sm font-semibold text-pine underline"
            >
              {customMode ? "Dela lika istället" : "Egna belopp"}
            </button>
          </div>
          <ul className="space-y-2">
            {active.map((m) => (
              <li key={m.id} className="flex items-center gap-3">
                <label className="flex flex-1 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={included.has(m.id)}
                    onChange={() => toggle(m.id)}
                    className="h-5 w-5 accent-pine"
                  />
                  <span>{m.name}</span>
                </label>
                {customMode && included.has(m.id) && (
                  <input
                    className="tnum w-28 rounded-lg border border-line bg-paper px-3 py-2 text-right text-sm outline-none focus:border-pine"
                    placeholder="0,00"
                    inputMode="decimal"
                    value={custom[m.id] ?? ""}
                    onChange={(e) =>
                      setCustom({ ...custom, [m.id]: e.target.value })
                    }
                  />
                )}
              </li>
            ))}
          </ul>
          {customMode && (
            <p
              className={`tnum mt-2 text-right text-sm ${
                Math.abs(customSum - (total || 0)) > 0.02 ? "text-rust" : "text-pine"
              }`}
            >
              Summa andelar: {customSum.toLocaleString("sv-SE", { minimumFractionDigits: 2 })}
              {Number.isFinite(total) && total > 0
                ? ` / ${total.toLocaleString("sv-SE", { minimumFractionDigits: 2 })}`
                : ""}
            </p>
          )}
        </div>

        {error && <p className="text-sm text-rust">{error}</p>}

        <div className="flex gap-2 pt-1">
          <button
            onClick={submit}
            disabled={busy}
            className="flex-1 rounded-xl bg-pine px-4 py-3 font-display font-bold text-white transition hover:bg-pine-dark disabled:opacity-50"
          >
            {busy ? "Sparar…" : "Spara utgift"}
          </button>
          <button
            onClick={onCancel}
            className="rounded-xl border border-line px-4 py-3 text-muted transition hover:border-ink hover:text-ink"
          >
            Avbryt
          </button>
        </div>
      </div>
    </div>
  );
}
