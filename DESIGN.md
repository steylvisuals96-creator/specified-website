# DESIGN.md — Specified (richting: Signatuurmerk)

Meetlat voor de redesign en voor `impeccable`. Referentiebeelden: `design/referentie/1-hero … 5-contact.jpg`
(goedgekeurd 2026-09-25). Waar dit document en de beelden verschillen, wint dit document.

## Idee in één zin

Twee founders als merk: een donker dossier over mensen die ingenieurs begrijpen. Techniek spreekt in
condensed kapitalen, de mensen spreken in cursieve serif, en één handtekening bewijst dat er echte
mensen achter zitten.

## Kleur

| Token | Hex | Rol |
| --- | --- | --- |
| `--ink-900` | `#14140E` | Canvas (olijf-zwart). Nooit puur zwart. |
| `--ink-800` | `#1D1E16` | Verhoogde vlakken: infokaarten, mobiel menu |
| `--olive-600` | `#3A3F2A` | Lijnen met nadruk, hover-rand, scrollbar |
| `--bone-100` | `#E9E7DD` | Hoofdtekst en koppen |
| `--bone-400` | `#A6A496` | Secundaire tekst, metadata (contrast ≥ 4.5:1 op canvas) |
| `--lime-300` | `#DFFD7B` | Merkaccent Specified (behouden). Knoppen, handtekening, merkwoord, focus |
| `--line` | `rgba(233,231,221,0.14)` | Haarlijnen tussen rijen en rond kaarten |

**Licht thema** (2026-11-12, wens Specified: de bezoeker kiest). Donker blijft de standaard en de referentie. In licht keren de tokens om: canvas `#F1EFE6` (papier), tekst `#14140E`, secundair `#55554A`. Limoen blijft als vlak (`--lime-vlak`, tekst erop `--on-lime`); als tekst of lijn wordt het accent `#47590A`. Nieuwe stijlen gebruiken dus altijd tokens, nooit een vaste kleur, en voor een limoen vlak `--lime-vlak` met `--on-lime`.

Regels:
- Limoen is schaars: per scherm maximaal één limoen vlak (knop óf hover-balk óf merkwoord) plus de handtekening.
- Tekst op limoen is altijd `--ink-900`, nooit wit.
- Geen gradients, geen gekleurde schaduwen, geen glow behalve de handtekening-streek.

Seizoensthema’s zijn sinds 2026-11-29 verwijderd (wens Sam): geen ornamenten of sneeuw meer.

## Typografie

| Rol | Font | Gebruik |
| --- | --- | --- |
| Display (merk) | **Bebas Neue** (behouden, `next/font/google`) | Koppen, hero, disciplines, contactkop. Altijd kapitalen. |
| Mens-accent | **Instrument Serif Italic** (`next/font/google`) | Alleen woorden over mensen of beslissingen: *possibilities*, *stap*, *missie*, *kennismaken*, en disciplines in de marquee om en om. |
| Tekst & UI | **IBM Plex Sans** (`next/font/google`, gewichten 400 tot 700) | Lopende tekst, navigatie, knoppen, metadata, cijfers (`font-variant-numeric: tabular-nums`). Sinds 2026-10-29, i.p.v. Instrument Sans: technischer, past bij de tekening. Ook in de CMS. |

Geen monospace-font: technische infokaartjes gebruiken IBM Plex Sans met tabulaire cijfers.

Schaal (basis 17px, verhouding 1.333 op tekst; display vrij geschaald op viewport):

| Stap | Grootte | Font / gewicht | Regelhoogte |
| --- | --- | --- | --- |
| `display-xl` | `clamp(4.5rem, 15vw, 15rem)` | Bebas 400 | 0.86 |
| `display-l` | `clamp(3.25rem, 9vw, 8.5rem)` | Bebas 400 | 0.9 |
| `display-m` | `clamp(2.5rem, 5vw, 4.5rem)` | Bebas 400 | 0.95 |
| `serif-accent` | zelfde grootte als de kop waarin het staat, optisch +4% | Instrument Serif Italic 400 | inherit |
| `title` | 1.75rem | IBM Plex Sans 600 | 1.15 |
| `body-l` | 1.1875rem | IBM Plex Sans 400 | 1.55 |
| `body` | 1.0625rem (17px) | IBM Plex Sans 400 | 1.6 |
| `meta` | 0.875rem | IBM Plex Sans 500, tabular-nums | 1.4 |

Regels:
- Geen fontWeight 300 of lager. Minimum 400.
- Geen tracked-out kapitalen-labels boven koppen. Kapitalen alleen in Bebas-koppen.
- Lopende tekst 60–70 tekens per regel (`max-width: 66ch`).
- Display-koppen gaan bewust boven de gebruikelijke 6rem: de richting vraagt reusachtige typografie.
  Tracking nooit strakker dan `-0.02em` (Bebas is al condensed); koppen met `text-wrap: balance`.
  Test elke kop met de echte CMS-tekst op 375px, 768px en 1440px; niets mag overlopen.
- Een kop mixt maximaal één serif-woord, en alleen als dat woord over mensen gaat.

## Layout & spacing

- 12-koloms raster, max-breedte 1440px, marge `clamp(20px, 4vw, 64px)`, gutter 24px.
- 8px-basis. Sectie-ruimte verticaal `clamp(96px, 14vw, 200px)`.
- Links uitgelijnd. Alleen de contactafsluiter staat gecentreerd.
- Display-koppen mogen tot de rand van het scherm lopen (bleed); tekstblokken blijven in het raster.

```
HERO (100svh, typografisch, geen foto's)
┌──────────────────────────────────────────────┐
│ SPECIFIED      Diensten Jobs Blog Over ons  [Neem contact op] │
│                              intro-tekst + 2 knoppen (rechts) │
│                                                               │
│ WE ENGINEER                                                   │
│ POSSIBILITIES.  ~~~handtekening door de onderste regel~~~     │
└──────────────────────────────────────────────┘
DISCIPLINES (scroll-scrub, rijen schuiven om en om links/rechts)
VOOR KANDIDATEN | VOOR BEDRIJVEN (2 kolommen, tekst + knop)
VACATURES (rijen met haarlijn, hover = limoen balk)
FOUNDERS (2 portretten + handtekening naast gezicht + infokaart)
CONTACT (gecentreerd, e-mail groot, 1 knop) + FOOTER
```

## Componenten

**Knoppen** — radius 0. Hoogte 52px, padding `0 28px`, IBM Plex Sans 600 16px, zinshoofdletter.
- Primair: limoen vlak, `--ink-900` tekst. Hover: vlak wordt `--bone-100`.
- Secundair: 1.5px rand `--bone-100`, transparant. Hover: rand en tekst limoen.
- Nooit pijltjes (→ ↗) in knoppen of links. Linktekst zegt wat er gebeurt ("Bekijk alle vacatures").

**Infokaart** — 1px rand `--line`, achtergrond `--ink-800`, padding 16–20px, radius 0. Inhoud: één waarde
(`title`, tabulaire cijfers) + één regel `meta`. Alleen echte gegevens uit de CMS; geen verzonnen cijfers.

**Vacaturerij** — haarlijn boven/onder, hoogte ≥ 88px. Kolommen: titel (`title`), regio, discipline,
niveau, contract (`meta`, `--bone-400`). Links in de rij het aantal dagen online in Bebas limoen
("3d", "12d") in plaats van 01/02/03: vacatures zijn geen volgorde, versheid is wel informatie.
Hover/focus: limoen balk over de volle breedte, tekst `--ink-900`. De hele rij is één link.

**Sfeerbeelden** — De diensten op de homepage tonen een pompinstallatie en een consultant van op de rug tijdens de inbedrijfstelling. De AI-beelden volgen dezelfde fotografische stijl, met olijfgrijs staal, natuurlijk licht en een klein groen statuslicht. Ze staan in de mediabibliotheek van het beheer. De hero blijft een technische tekening.

**Positionering** — Specified is een engineering consultancy firm met eigen consultants die bij klanten
worden ingezet (elektromechanisch, voor de industrie), geen klassiek recruitmentbureau. Alle teksten
komen van hun huidige site specified.be, in `lib/inhoud.ts` (CMS-teksten zijn voorlopig voorbeeld).

**Hero: technische tekening** — `components/HeroTekening.tsx`. Het woord SPECIFIED op een tekenblad
(raster 48px, dubbele rand, vakaanduiding A–D en 1–6). Scrollend wordt het een tekening: letters als
limoen contour, uit elkaar met een streep-punt-middellijn, elke letter een callout. De callouts vormen
een acrostichon (Studies, Projecten, Elektromechanica, Consultants, Industrie, Focus, Integratie, Extra
mile, Drive); de eerste letter staat in limoen. Daarna een titelblok met de handtekening, en het woord
klikt in limoen samen onder de kop. Staand scherm: het woord rechtop, callouts rechts.

**Handtekening** — SVG-pad in `--lime-300`, 3px streek, ronde uiteinden. Staat naast of onder een
portret, nooit over een gezicht. Doel: echte handtekeningen van Tom en Simon (op papier, gevectoriseerd);
tot dan een placeholder-pad.

**Portretten** — alleen in de founders-sectie, niet in de hero (keuze Sam 2026-09-25: geen cut-outs).
De originele foto's als rechthoekige portretten (3:4), donkere grade: verzadiging 0.75, helderheid −8%,
contrast +8%, plus een verloop van `--ink-900` onderaan zodat de infokaart erin overloopt.
Geen AI-hertekende gezichten, geen uitgeknipte foto's.

**Focus** — 2px outline `--lime-300`, offset 3px, op alles wat focusbaar is.

**Browser-oppervlakken** — ook in het palet:
- Tekstselectie: achtergrond `--lime-300`, tekst `--ink-900`.
- Caret in formuliervelden: `caret-color: var(--lime-300)`.
- Scrollbar: duim `--olive-600`, spoor `--ink-900`, 10px (`scrollbar-color` + webkit-fallback).
- Links in lopende tekst: onderlijn 1px, `text-underline-offset: 0.2em`, hover limoen.
- Cijfers in tabellen, vacaturerijen en infokaarten: `tabular-nums`.

**Staten** (alle inhoud komt uit de CMS, dus elk blok heeft ze):
- Geen vacatures: één zin + knop "Stuur een open sollicitatie" (mailto), geen lege lijst.
- CMS onbereikbaar: sectie valt terug op de laatst gebouwde versie (ISR); nooit een foutmelding
  aan de bezoeker, wel een log.
- Ontbrekende teamfoto: portret wordt een ink-800 vlak met de naam in Bebas, geen kapot beeld.
- Knoppen: hover, focus, active (schaal 0,96; sinds 2026-11-29), disabled (40% dekking, geen cursor-pointer).

## Motion

Eén doorlopend scroll-verhaal in de hero (de technische tekening), en per sectie één eigen scroll-moment (keuze Sam 2026-09-26: de site moet voelbaar scrollen). Elk moment heeft een ander karakter; nooit dezelfde fade op elke sectie.

Basisregel: alles is zichtbaar in de HTML zonder JavaScript. Animatie verfraait een pagina die al af is;
de beginstaat wordt pas door JS gezet vlak voor het afspelen (geen verborgen content bij trage JS).
Easing standaard exponentieel uit (`cubic-bezier(0.22,1,0.36,1)`); naast transform/opacity mogen ook
`clip-path` en `mask` (voor het onthullen van de kopregels).

| Moment | Wat | Timing |
| --- | --- | --- |
| Hero: technische tekening (scroll, sticky) | Blad blijft 420vh staan (CSS sticky + echt ruimte-element). Volgorde: vulling → contour en letters uit elkaar; middellijn; callouts tekenen zich letter per letter; maatlijn; callouts wijken; titelblok en handtekening; woord klikt in limoen samen; kop en knoppen verschijnen. Zonder JS of met reduced motion: woord, kop en knoppen stilstaand | scrub 0,8 |
| Diensten (scroll) | Beeld opent als een sluiter (`clip-path` inset → 0) en zoomt uit | scrub |
| Vacatures (scroll, eenmalig) | Eén limoen veeg golft over de rijen | 0,35 s in + 0,4 s uit, 90ms stagger |
| Founders (scroll) | Foto schuift trager dan de pagina (diepte) | scrub |
| Contact (scroll) | Kop groeit van 82% naar volle maat; onderlijn onder het e-mailadres trekt zich | scrub |
| Disciplines (scroll-scrub) | Rijen bewegen horizontaal met de scroll, om en om links/rechts, GSAP ScrollTrigger `scrub: 0.6` | gekoppeld aan scroll, geen eigen duur |
| Hero-laadmoment (één keer) | Letters van SPECIFIED rijzen per letter op (40ms stagger), de rand van het blad tekent zich | 820ms `cubic-bezier(0.22,1,0.36,1)`; rand 1,6 s |
| Hero: natekenen (scroll) | Contour tekent zich rond elke letter terwijl de vulling vervaagt; callout-punten ploppen (back.out), labels schuiven in; beeldmerk klikt met lichte overshoot en het logo licht één keer op | scrub |
| Logo nav/footer (gebruiker) | Hover/focus: kom en boog wijken uit elkaar en klikken in limoen terug | 620ms `cubic-bezier(0.22,1,0.36,1)` |
| Vizier (muiswijzer) | CAD-vizierkruis in limoen (verschil-overvloei); boven klikbaar een kader van vier hoekjes; boven het blad x/y-coördinaten; alleen `pointer: fine`, tekstvelden houden de tekstcursor | 200ms |
| Vloeiend scrollen | Lenis (lerp 0,1) op desktop met muis/trackpad, gekoppeld aan gsap.ticker; nooit op touch of bij reduced motion | doorlopend |
| Vacaturerij (gebruiker) | Limoen balk schuift van links in | 220ms `cubic-bezier(0.2,0,0,1)` |
| Knoppen (gebruiker) | Kleurwissel | 160ms ease-out |
| Knoppen indrukken (gebruiker) | Schaal 0,96; icoonknoppen 0,92. Primaire knop heeft een fijn lichtrandje | 120ms exponentieel uit |
| Themaknop (gebruiker) | Zon en maan vervagen en schalen in elkaar | 220ms |
| Formulier verstuurd (eenmalig) | Vinkje tekent zich, één puls | 420ms + 700ms |
| Vacature openen (gebruiker) | De titel in de rij groeit door tot de paginakop (React ViewTransition) | 380ms; de rest van de pagina vloeit kort over. Terug in de browser: geen animatie |
| Voetband | Zijkanten lopen zacht uit (mask) | statisch |
| Scrollhint hero (uitleg, 2026-11-29) | Alleen de pijl beweegt 8 px naar beneden en terug; tekst blijft stil. Pauzeert zodra de bezoeker scrolt, hervat bovenaan. Volgt de bestaande CSS-curve via `var(--ease-out)`, alleen transform; zonder JS of bij beperkte beweging geen animatie | 2,2 s per cyclus met rustmoment; start na 0,8 s |

Verboden: fade-in-up op elke sectie, parallax op tekstblokken, custom cursor (de huidige `CursorGlow`
verdwijnt), animaties die blijven lopen zonder reden. Uitzondering: de SPECIFIED-marquee in de footer
beweegt traag (60s per cyclus) en stopt bij hover.

`prefers-reduced-motion: reduce`: geen laadsequentie (alles direct zichtbaar, handtekening volledig
getekend), disciplines statisch als lijst, marquee stil.

## Toegankelijkheid

- Contrast tekst ≥ 4.5:1, grote koppen ≥ 3:1. `--bone-400` alleen voor tekst vanaf 14px.
- Decoratieve display-tekst die dubbel is met echte content krijgt `aria-hidden`.
- Alle cijfers en teksten staan in de HTML vóór JavaScript (geen "0+" die pas later telt).

## Huisregels (niet onderhandelbaar)

> Deze regels gelden voor de website. Het beheer (`beheer/`) heeft sinds 2026-11-29 een eigen UI-systeem naar een dashboardkit (pills, afgeronde panelen, mono-etiketten), op vraag van Sam; zie DRAAIBOEK.md deel 4.

Geen stip-labels, geen pill-knoppen, geen →/↗-pijltjes, geen fontWeight 300, geen identieke
fade-animaties, geen middle-dot-reeksen als opmaak (`A · B · C`) in de UI.

## UI/UX-standaard (2026-11-29)

De twintig punten uit `~/.claude/design/ui-ux-tips.md` gelden ook hier. Op de website niet van
toepassing: concentrische hoeken en gelaagde schaduwen (radius 0, geen schaduwen); elastisch
scrollen blijft het native gedrag.
