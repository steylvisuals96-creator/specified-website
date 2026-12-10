# Specified — website

Publieke site van Specified, een recruitmentkantoor voor engineeringprofielen.
Next.js 16 met Tailwind v4 en framer-motion.

Alle inhoud (vacatures, blog, team, homepage- en paginateksten) komt uit
Supabase en wordt beheerd in `beheer/` (zie `beheer/README.md`). Website en
beheer staan in deze ene repo en hebben elk een eigen Vercel-project.

## Lokaal draaien

```bash
npm install && npm run dev
```

Draait op http://localhost:3000. Kopieer `.env.example` naar `.env.local` om de
inhoud uit Supabase te lezen.

## Hoe de content binnenkomt

| Bron | Waar |
| --- | --- |
| Vacatures | `app/page.tsx` (5 recentste), `app/vacatures/page.tsx` (alle) |
| Blog | `lib/blog.ts` |
| Team, instellingen, stats | `lib/settings.ts` |

Pagina's draaien op `revalidate = 60`: een wijziging in het beheer staat binnen een
minuut op de site, zonder redeploy.

De database geeft anoniem alleen terug wat op de website mag staan (RLS).

## Cookies en analytics

Vercel Analytics en Speed Insights laden **pas na toestemming**. De keten:

- `lib/consent.ts` — leest en schrijft de keuze, en meldt wijzigingen
- `components/CookieBanner.tsx` — vraagt de keuze
- `components/AnalyticsGate.tsx` — mount de scripts alleen bij "accepted"
- `components/CookieVoorkeurenLink.tsx` — in de footer, maakt de keuze herroepbaar

Voeg je een script toe dat gegevens verzamelt, hang het dan achter dezelfde
gate. Anders klopt de privacyverklaring niet meer.

## Security headers

`next.config.ts` zet CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`,
`Referrer-Policy` en `Permissions-Policy` op alle routes. De CSP heeft nog
`'unsafe-inline'` voor scripts nodig, omdat Next.js en Vercel Analytics inline
scripts injecteren; dat kan pas weg met nonces per request.

Voeg je een externe dienst toe (fonts, embeds, tracking), dan moet de bijhorende
host expliciet in de CSP. Zonder dat blokkeert de browser hem stil.

## Deploy

Vercel, automatisch bij een push naar `main`.
