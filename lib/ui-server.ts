import { LEEST_UIT_SUPABASE, supabaseLees } from "./beheer";
import type { Taal } from "./taal";
import { UI_PAGINAS, uiSleutels, type UiOverrides } from "./ui-teksten";

/** De aangepaste vaste teksten van een taal. Bij een fout: niets, dan gelden de standaarden. */
export async function getUiOverrides(taal: Taal): Promise<UiOverrides> {
  if (!LEEST_UIT_SUPABASE) return {};
  try {
    const sleutels = UI_PAGINAS.map((s) => `"${taal === "nl" ? s : `${taal}:${s}`}"`).join(",");
    const rijen = await supabaseLees<{ waarde: unknown }>(`pagina_inhoud?select=waarde&sleutel=in.(${encodeURIComponent(sleutels)})`);
    return Object.assign({}, ...rijen.map((r) => uiSleutels(r.waarde)));
  } catch {
    return {};
  }
}
