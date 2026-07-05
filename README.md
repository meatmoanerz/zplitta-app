# Zplitta

Dela utgifter med vänner — utan konto. Splitwise-liknande app byggd med Next.js + Supabase.

## Så funkar det
- Skapa en grupp → få en 6-teckens inbjudningskod
- Andra går med via koden och väljer ett namn (samma namn igen = samma person, ny enhet)
- Lägg till utgifter (dela lika eller egna belopp), se saldon och "vem är skyldig vem"
- Markera betalningar som gjorda

## Teknik
- Ingen inloggning: varje medlem får en hemlig token (localStorage). All data hämtas/skrivs via API-routes som validerar token server-side med Supabase service role. RLS är aktiverat utan policies — anon-nyckeln kan inte läsa något.
- Tabeller i Supabase med `split_`-prefix: `split_groups`, `split_members`, `split_expenses`, `split_expense_shares`, `split_settlements`.

## Env-variabler (Vercel / .env.local)
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=   # endast server, aldrig NEXT_PUBLIC_
```

## Utveckling
```
npm install
npm run dev
```
