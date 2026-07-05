"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  clearPhone,
  getMemberships,
  getSavedPhone,
  removeMembership,
  saveMembership,
  savePhone,
} from "@/lib/storage";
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
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(() => {
    setMemberships(getMemberships());
    setPhone(getSavedPhone());
  }, []);

  async function createGroup() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groupName, memberName, phone }),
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
        body: JSON.stringify({ code, memberName, phone }),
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
    "neo-inset w-full px-5 py-4 text-base text-ink placeholder:text-muted outline-none focus:ring-2 focus:ring-sage/40";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-14 pt-12">
      {/* Hero */}
      <header className="mb-10 flex flex-col items-center text-center">
        <div className="neo mb-5 flex h-24 w-24 items-center justify-center rounded-full">
          <span className="font-display text-4xl font-extrabold text-sage">Z</span>
        </div>
        <h1 className="font-display text-4xl font-extrabold tracking-tight">
          Zplitta
        </h1>
        <p className="mt-2 max-w-[26ch] text-muted">
          Dela utgifter med vänner — utan konto, utan krångel.
        </p>
      </header>

      {memberships.length > 0 && mode === "none" && (
        <section className="mb-8">
          <h2 className="mb-3 px-1 font-display text-lg font-bold">Mina grupper</h2>
          <ul className="space-y-3">
            {memberships.map((m) => (
              <li key={m.groupId} className="neo neo-press flex items-center">
                <button
                  onClick={() => router.push(`/g/${m.groupId}`)}
                  className="flex-1 px-5 py-4 text-left"
                >
                  <span className="block font-display text-lg font-bold">
                    {m.groupName}
                  </span>
                  <span className="text-sm text-muted">som {m.memberName}</span>
                </button>
                <button
                  onClick={() => forget(m.groupId)}
                  aria-label={`Glöm ${m.groupName} på den här enheten`}
                  className="mr-3 flex h-10 w-10 items-center justify-center rounded-full text-muted transition hover:bg-blush-soft hover:text-blush"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 px-1 text-xs text-muted">
            ✕ glömmer bara gruppen på den här enheten — gå med igen med koden.
          </p>
        </section>
      )}

      {mode === "none" ? (
        <>
          <div className="space-y-4">
            <button
              onClick={() => setMode("create")}
              className="neo-pill neo-press w-full bg-sage px-5 py-4 font-display text-lg font-bold text-white hover:bg-sage-deep"
            >
              Skapa ny grupp
            </button>
            <button
              onClick={() => setMode("join")}
              className="neo-pill neo-press w-full bg-raised px-5 py-4 font-display text-lg font-bold text-sage"
            >
              Gå med via kod
            </button>
          </div>
          <div className="mt-auto pt-10">
            <PhoneCard
              phone={phone}
              memberships={memberships}
              onPhoneChange={setPhone}
              onMembershipsChange={() => setMemberships(getMemberships())}
            />
          </div>
        </>
      ) : (
        <div className="neo p-6">
          <h2 className="mb-5 font-display text-2xl font-bold">
            {mode === "create" ? "Skapa ny grupp" : "Gå med i grupp"}
          </h2>
          <div className="space-y-4">
            {mode === "create" ? (
              <input
                className={inputCls}
                placeholder="Gruppnamn, t.ex. Fjällresan 2026"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
              />
            ) : (
              <input
                className={`${inputCls} text-center font-mono text-xl uppercase tracking-[0.4em]`}
                placeholder="KOD"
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
            {error && <p className="px-1 text-sm text-blush">{error}</p>}
            <div className="flex gap-3 pt-2">
              <button
                onClick={mode === "create" ? createGroup : joinGroup}
                disabled={busy}
                className="neo-pill neo-press flex-1 bg-sage px-5 py-4 font-display font-bold text-white hover:bg-sage-deep disabled:opacity-50"
              >
                {busy ? "Vänta…" : mode === "create" ? "Skapa grupp" : "Gå med"}
              </button>
              <button
                onClick={() => {
                  setMode("none");
                  setError(null);
                }}
                className="neo-pill neo-press bg-raised px-6 py-4 font-semibold text-muted"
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

function PhoneCard({
  phone,
  memberships,
  onPhoneChange,
  onMembershipsChange,
}: {
  phone: string | null;
  memberships: Membership[];
  onPhoneChange: (p: string | null) => void;
  onMembershipsChange: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [recover, setRecover] = useState(false);
  const [phoneInput, setPhoneInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const inputCls =
    "neo-inset w-full px-5 py-3.5 text-base text-ink placeholder:text-muted outline-none focus:ring-2 focus:ring-sage/40";

  async function link() {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/link-phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phoneInput,
          tokens: memberships.map((m) => m.memberToken),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Något gick fel.");
      savePhone(data.phone);
      onPhoneChange(data.phone);
      setMsg(
        data.linked > 0
          ? `${data.linked} grupp(er) kopplade till ditt nummer.`
          : "Nummer sparat! Grupper du skapar eller går med i kopplas automatiskt."
      );
      setOpen(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Något gick fel.");
    }
    setBusy(false);
  }

  async function doRecover() {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneInput, name: nameInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Något gick fel.");
      const found = data.memberships as Membership[];
      if (found.length === 0) {
        setError("Inga grupper hittades för det numret och namnet.");
      } else {
        for (const m of found) saveMembership(m);
        onMembershipsChange();
        savePhone(phoneInput);
        setMsg(`Hittade ${found.length} grupp(er)! De ligger nu under Mina grupper.`);
        setOpen(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Något gick fel.");
    }
    setBusy(false);
  }

  if (phone && !open) {
    return (
      <div className="neo-sm flex items-center gap-3 px-5 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sage-soft text-lg">
          ✓
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{phone}</p>
          <p className="text-xs text-muted">
            Nya grupper kopplas automatiskt till ditt nummer
          </p>
        </div>
        <button
          onClick={() => {
            clearPhone();
            onPhoneChange(null);
          }}
          className="shrink-0 text-sm font-semibold text-muted underline underline-offset-2 hover:text-blush"
        >
          Koppla från
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <div className="space-y-2">
        <button
          onClick={() => {
            setOpen(true);
            setRecover(false);
          }}
          className="neo-sm neo-press w-full px-5 py-4 text-left"
        >
          <p className="font-display font-bold">Skydda dina grupper</p>
          <p className="mt-0.5 text-sm text-muted">
            Koppla ditt telefonnummer så kan du hitta grupperna igen på en ny
            enhet.
          </p>
        </button>
        <button
          onClick={() => {
            setOpen(true);
            setRecover(true);
          }}
          className="w-full py-1 text-center text-sm font-semibold text-sage underline underline-offset-2"
        >
          Ny enhet? Hitta mina grupper
        </button>
        {msg && <p className="px-1 text-center text-sm text-sage">{msg}</p>}
      </div>
    );
  }

  return (
    <div className="neo p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">
          {recover ? "Hitta mina grupper" : "Koppla telefonnummer"}
        </h2>
        <button
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          aria-label="Stäng"
          className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-well"
        >
          ✕
        </button>
      </div>
      <div className="space-y-3">
        <input
          className={inputCls}
          type="tel"
          autoComplete="tel"
          placeholder="Telefonnummer, t.ex. 070 123 45 67"
          value={phoneInput}
          onChange={(e) => setPhoneInput(e.target.value)}
        />
        {recover && (
          <input
            className={inputCls}
            placeholder="Ditt namn (som i grupperna)"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
          />
        )}
        {!recover && (
          <p className="px-1 text-xs text-muted">
            {memberships.length > 0
              ? `Numret kopplas till dina ${memberships.length} grupp(er) på den här enheten och används för nya grupper framöver.`
              : "Numret sparas och kopplas automatiskt till grupper du skapar eller går med i."}{" "}
            Ingen verifiering, inga SMS.
          </p>
        )}
        {error && <p className="px-1 text-sm text-blush">{error}</p>}
        <button
          onClick={recover ? doRecover : link}
          disabled={busy || !phoneInput.trim() || (recover && !nameInput.trim())}
          className="neo-pill neo-press w-full bg-sage px-5 py-3.5 font-display font-bold text-white hover:bg-sage-deep disabled:opacity-50"
        >
          {busy ? "Vänta…" : recover ? "Hitta grupper" : "Koppla nummer"}
        </button>
        <button
          onClick={() => {
            setRecover(!recover);
            setError(null);
          }}
          className="w-full pt-1 text-center text-sm font-semibold text-sage underline underline-offset-2"
        >
          {recover
            ? "Vill du koppla numret på den här enheten istället?"
            : "Ny enhet? Hitta mina grupper"}
        </button>
      </div>
    </div>
  );
}
