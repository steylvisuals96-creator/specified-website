/** Boven de opslaanbalk van elke Engelse editor: gaat de wijziging ook naar het Nederlands? */
export default function NederlandsMee() {
  return (
    <div className="mt-6">
      <label className="schakel">
        <input type="checkbox" name="__terug" defaultChecked />
        <span className="schakel-baan" aria-hidden="true" />
        Nederlands mee aanpassen
      </label>
      <p className="veld-hint">Wat je hier wijzigt, wordt ook naar het Nederlands vertaald. Zet uit als je alleen de Engelse vertaling verbetert.</p>
    </div>
  );
}
