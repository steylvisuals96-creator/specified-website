export default function StatistiekBeleid({ en = false }: { en?: boolean }) {
  return en ? (
    <>
      <h2>Visitor statistics without cookies</h2>
      <p>
        To understand and improve this website, we measure which pages are visited, how visitors reach
        them, selected clicks, and loading speed. We record the device type, country, referring site and,
        where available, campaign tags. This measurement uses no cookies. We use the IP address and
        browser information to calculate a visitor code that changes each day. We do not store the IP
        address or the full browser information in our statistics.
      </p>
      <p>
        We keep the measurement data for 13 months with Supabase in Frankfurt, Germany. When you
        submit a form, we attach the source of your visit to your request if we can match it to your
        visit that day. This may include the channel, campaign and landing page. That information
        follows the retention period of your request.
      </p>
    </>
  ) : (
    <>
      <h2>Bezoekersstatistieken zonder cookies</h2>
      <p>
        Om deze website te verbeteren meten we welke pagina’s bezocht worden, hoe bezoekers erop
        terechtkomen, bepaalde klikken en de laadsnelheid. We registreren het toesteltype, het land,
        de verwijzende site en, indien aanwezig, campagnelabels. Deze meting gebruikt geen cookies.
        We gebruiken het IP-adres en browsergegevens om een bezoekerscode te berekenen die elke dag
        verandert. We bewaren het IP-adres en de volledige browsergegevens niet in onze statistieken.
      </p>
      <p>
        We bewaren de meetgegevens 13 maanden bij Supabase in Frankfurt, Duitsland. Als je een
        formulier verstuurt en we je bezoek van die dag kunnen koppelen, bewaren we de herkomst bij
        je aanvraag. Dat kan het kanaal, de campagne en de landingspagina omvatten. Die gegevens
        volgen de bewaartermijn van je aanvraag.
      </p>
    </>
  );
}
