import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Woordmerk } from "@/components/Merk";
import { supabaseServer } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Inloglink bevestigen", referrer: "no-referrer" };

type Parameters = Record<string, string | string[] | undefined>;

export default async function Bevestig({ searchParams }: { searchParams: Promise<Parameters> }) {
  const { token_hash: tokenHash, type } = await searchParams;
  if (typeof tokenHash !== "string" || !tokenHash || tokenHash.length > 512 || (type !== "invite" && type !== "recovery")) {
    redirect("/login?link=ongeldig");
  }

  const verificatie: { token_hash: string; type: "invite" | "recovery" } = { token_hash: tokenHash, type };

  // De serveractie wisselt de link pas in na een klik. Linkpreviews mogen hem vrij openen.
  async function bevestigen() {
    "use server";
    const sb = await supabaseServer();
    const { error } = await sb.auth.verifyOtp(verificatie);
    if (error) redirect("/login?link=ongeldig");
    redirect("/auth/wachtwoord");
  }

  return (
    <main className="min-h-dvh grid place-items-center px-4 py-12">
      <div className="w-full max-w-[420px]">
        <Woordmerk hoogte={24} />
        <h1 className="text-[clamp(3rem,9vw,4.25rem)] mt-8">Inloglink bevestigen</h1>
        <p className="stil my-6">Bevestig je inloglink om je wachtwoord te kiezen.</p>
        <form action={bevestigen}>
          <button type="submit" className="knop">Inloglink bevestigen</button>
        </form>
      </div>
    </main>
  );
}
