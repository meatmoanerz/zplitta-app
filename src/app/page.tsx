"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getMemberships, removeMembership, saveMembership } from "@/lib/storage";
import type { Membership } from "@/lib/types";

type Mode = "none" | "create" | "join";

export default function Home() {
  const router = useRouter();
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [mode, setMode] = useState<Mode>("none");
  const [groupName, setGroupName] = useState("");
  const [memberName, setMemberName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setMemberships(getMemberships());
  }, []);

  async function createGroup() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupName, memberName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Något gick fel.");
      saveMembership({
        groupId: data.group.id,
        groupName: data.group.name,
        memberToken: data.memberToken,
        memberName: data.member.name,
      });
      router.push(`/g/${data.group.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Något gick fel.");
      setBusy(false);
    }
  }

  async function joinGroup() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, memberName }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Något gick fel.");
      saveMembership({
        groupId: data.group.id,
        groupName: data.group.name,
        memberToken: data.memberToken,
        memberName: data.member.name,
      });
      router.push(`/g/${data.group.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Något gick fel.");
      setBusy(false);
    }
  }

  function forget(groupId: string) {
    removeMembership(groupId);
    setMemberships(getMemberships());
  }

  const inputCls =
    "w-full rounded-xl border border-line bg-card px-4 py-3 text-base outline-none focus:border-pine focus:ring-2 focus:ring-pine/20";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-10">
      <header className="mb-10">
        <h1 className="font-display text-5xl font-extrabold tracking-tight text-pine">
          Zplitta
        </h1>
        <p className="mt-2 text-muted">
          Dela utgifter med vänner — utan konto, utan krångel.
        </p>
      </header>

      {memberships.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 font-display text-lg font-bold">Mina grupper</h2>
          <ul className="space-y-2">
            {memberships.map((m) => (
              <li key={m.groupId} className="flex items-center gap-2">
                <button
                  onClick={() => router.push(`/g/${m.groupId}`)}
                  className="flex-1 rounded-xl border border-line bg-card px-4 py-3 text-left transition hover:border-pine"
                >
                  <span className="block font-semibold">{m.groupName}</span>
                  <span className="text-sm text-muted">som {m.memberName}</span>
                </button>
                <button
                  onClick={() => forget(m.groupId)}
                  aria-label={`Glöm ${m.groupName} på den här enheten`}
                  className="rounded-xl border border-line px-3 py-3 text-muted transition hover:border-rust hover:text-rust"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            ✕ glömmer bara gruppen på den här enheten — gå med igen med koden.
          </p>
        </section>
      )}

      {mode === "none" && (
        <div className="space-y-3">
          <button
            onClick={() => setMode("create")}
            className="w-full rounded-xl bg-pine px-4 py-4 font-display text-lg font-bold text-white transition hover:bg-pine-dark"
          >
            Skapa ny grupp
          </button>
          <button
            onClick={() => setMode("join")}
            className="w-full rounded-xl border-2 border-pine px-4 py-4 font-display text-lg font-bold text-pine transition hover:bg-pine-soft"
          >
            Gå med via kod
          </button>
        </div>
      )}

      {mode !== "none" && (
        <div className="rounded-2xl border border-line bg-card p-5">
          <h2 className="mb-4 font-display text-xl font-bold">
            {mode === "create" ? "Skapa ny grupp" : "Gå med i grupp"}
          </h2>
          <div className="space-y-3">
            {mode === "create" ? (
              <input
                className={inputCls}
                placeholder="Gruppnamn, t.ex. Fjällresan 2026"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
              />
            ) : (
              <input
                className={`${inputCls} font-mono uppercase tracking-widest`}
                placeholder="Inbjudningskod"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={6}
              />
            )}
            <input
              className={inputCls}
              placeholder="Ditt namn"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
            />
            {error && <p className="text-sm text-rust">{error}</p>}
            <div className="flex gap-2 pt-1">
              <button
                onClick={mode === "create" ? createGroup : joinGroup}
                disabled={busy}
                className="flex-1 rounded-xl bg-pine px-4 py-3 font-display font-bold text-white transition hover:bg-pine-dark disabled:opacity-50"
              >
                {busy ? "Vänta…" : mode === "create" ? "Skapa" : "Gå med"}
              </button>
              <button
                onClick={() => {
                  setMode("none");
                  setError(null);
                }}
                className="rounded-xl border border-line px-4 py-3 text-muted transition hover:border-ink hover:text-ink"
              >
                Avbryt
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
