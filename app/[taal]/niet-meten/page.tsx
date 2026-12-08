import LegalPage from "@/components/LegalPage";
import NietMetenKeuze from "@/components/NietMetenKeuze";
import { huidigeTaal } from "@/lib/taal-server";

export const metadata = {
  title: "Statistieken | Specified",
  robots: { index: false, follow: false },
};

/** Voor het team van Specified: het eigen toestel uitsluiten van de bezoekersstatistieken (link in het beheer). */
export default async function NietMetenPagina() {
  const en = (await huidigeTaal()) === "en";
  return (
    <LegalPage title={en ? "Visitor statistics" : "Bezoekersstatistieken"} updated={en ? "December 8, 2026" : "8 december 2026"}>
      <p>
        {en
          ? "Team members can exclude their own device here, so their visits do not count in the statistics. This is stored only in this browser, without a cookie."
          : "Teamleden sluiten hier hun eigen toestel uit, zodat hun bezoeken niet meetellen in de statistieken. Dat wordt alleen in deze browser bewaard, zonder cookie."}
      </p>
      <NietMetenKeuze en={en} />
    </LegalPage>
  );
}
