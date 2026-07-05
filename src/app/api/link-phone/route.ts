import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { jsonError, normalizePhone } from "@/lib/server";

export const runtime = "nodejs";

/**
 * POST { phone, tokens: string[] } → sätter telefonnummer på medlemmarna bakom
 * dessa tokens (den här enhetens medlemskap). Tokens bevisar innehav, så ingen
 * ytterligare verifiering behövs.
 */
export async function POST(req: Request) {
  let body: { phone?: string; tokens?: string[] };
  try {
    body = await req.json();
  } catch {
    return jsonError("Ogiltig JSON.");
  }

  const phone = normalizePhone(body.phone);
  if (!phone) return jsonError("Ogiltigt telefonnummer.");

  const tokens = (body.tokens ?? [])
    .filter((t) => /^[0-9a-f-]{36}$/i.test(t))
    .slice(0, 50);
  if (tokens.length === 0) return jsonError("Inga medlemskap att koppla.");

  const { data, error } = await supabaseAdmin()
    .from("split_members")
    .update({ phone })
    .in("token", tokens)
    .select("id");
  if (error) return jsonError(error.message, 500);

  return Response.json({ linked: (data ?? []).length, phone });
}
