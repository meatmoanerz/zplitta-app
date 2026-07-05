"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabaseBrowser";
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
  const [session, setSession] = useState<Session | null>(null);

  // Synka konto ↔ localStorage: koppla lokala medlemskap + hämta kontots grupper
  const syncAccount = useCallback(async (s: Session) => {
    const local = getMemberships();
    if (local.length > 0) {
      await fetch("/api/link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${s.access_token}`,
        },
        body: JSON.stringify({ tokens: local.map((m) => m.memberToken) }),
      }).catch(() => {});
    }
    const res = await fetch("/api/my-groups", {
      headers: { Authorization: `Bearer ${s.access_token}` },
    }).catch(() => null);
    if (res?.ok) {
      const { memberships: remote } = (await res.json()) as {
        memberships: Membership[];
      };
      for (const m of remote) saveMembership(m);
      setMemberships(getMemberships());
    }
  }, []);

  useEffect(() => {
    setMemberships(getMemberships());
    const sb = supabaseBrowser();
    sb.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) syncAccount(data.session);
    });
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (s) syncAccount(s);
    });
    return () => sub.subscription.unsubscribe();
  }, [syncAccount]);

  async function authHeader(): Promise<Record<string, string>> {
    const { data } = await supabaseBrowser().auth.getSession();
    return data.session
      ? { Authorization: `Bearer ${data.session.access_token}` }
      : {};
  }

  async function createGroup() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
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
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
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
            <AccountCard session={session} />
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

function AccountCard({ session }: { session: Session | null }) {
  const [open, setOpen] = useState(false);
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setBusy(true);
    setError(null);
    setMsg(null);
    const sb = supabaseBrowser();
    try {
      if (signup) {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (!data.session) {
          setMsg("Kolla din mejl och bekräfta kontot — logga sedan in här.");
        } else {
          setMsg("Konto skapat! Dina grupper är nu kopplade.");
          setOpen(false);
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        setOpen(false);
      }
    } catch (e) {
      const m = e instanceof Error ? e.message : "Något gick fel.";
      setError(
        m.includes("Invalid login")
          ? "Fel e-post eller lösenord."
          : m.includes("already registered")
            ? "E-posten har redan ett konto — logga in istället."
            : m
      );
    }
    setBusy(false);
  }

  async function logout() {
    await supabaseBrowser().auth.signOut();
  }

  const inputCls =
    "neo-inset w-full px-5 py-3.5 text-base text-ink placeholder:text-muted outline-none focus:ring-2 focus:ring-sage/40";

  if (session) {
    return (
      <div className="neo-sm flex items-center gap-3 px-5 py-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sage-soft text-lg">
          ✓
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{session.user.email}</p>
          <p className="text-xs text-muted">
            Dina grupper är kopplade till kontot
          </p>
        </div>
        <button
          onClick={logout}
          className="shrink-0 text-sm font-semibold text-muted underline underline-offset-2 hover:text-blush"
        >
          Logga ut
        </button>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="neo-sm neo-press w-full px-5 py-4 text-left"
      >
        <p className="font-display font-bold">Skydda dina grupper</p>
        <p className="mt-0.5 text-sm text-muted">
          Skapa ett konto med e-post så följer grupperna med om du byter enhet
          eller rensar webbläsaren.
        </p>
      </button>
    );
  }

  return (
    <div className="neo p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="font-display text-xl font-bold">
          {signup ? "Skapa konto" : "Logga in"}
        </h2>
        <button
          onClick={() => {
            setOpen(false);
            setError(null);
            setMsg(null);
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
          type="email"
          autoComplete="email"
          placeholder="E-post"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          className={inputCls}
          type="password"
          autoComplete={signup ? "new-password" : "current-password"}
          placeholder={signup ? "Välj lösenord (minst 6 tecken)" : "Lösenord"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <p className="px-1 text-sm text-blush">{error}</p>}
        {msg && <p className="px-1 text-sm text-sage">{msg}</p>}
        <button
          onClick={submit}
          disabled={busy || !email.trim() || password.length < 6}
          className="neo-pill neo-press w-full bg-sage px-5 py-3.5 font-display font-bold text-white hover:bg-sage-deep disabled:opacity-50"
        >
          {busy ? "Vänta…" : signup ? "Skapa konto" : "Logga in"}
        </button>
        <button
          onClick={() => {
            setSignup(!signup);
            setError(null);
            setMsg(null);
          }}
          className="w-full pt-1 text-center text-sm font-semibold text-sage underline underline-offset-2"
        >
          {signup ? "Har du redan ett konto? Logga in" : "Ny här? Skapa konto"}
        </button>
      </div>
    </div>
  );
}
