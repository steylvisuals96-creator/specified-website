import { notFound } from "next/navigation";
import { jsonLdTekst, kruimelpad, metDelen } from "@/lib/seo-metadata";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import ArtikelWeergave from "@/components/ArtikelWeergave";
import { getBlogPost, getBlogPosts } from "@/lib/blog";
import { getSettings } from "@/lib/settings";
import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site";
import { huidigeTaal } from "@/lib/taal-server";
import { lokaalPad } from "@/lib/taal";

export const revalidate = 60;

export async function generateStaticParams() {
  const posts = await getBlogPosts();
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const taal = await huidigeTaal();
  const post = await getBlogPost(slug, taal);
  if (!post) return { title: taal === "en" ? "Article not found" : "Artikel niet gevonden" };

  const titel = post.metaTitel || post.titel;
  const beschrijving = post.metaBeschrijving || post.samenvatting || "";
  // Met een vertaling is de Engelse pagina een eigen pagina; anders is de Nederlandse de echte.
  const nl = `/blog/${post.slug}`;
  const eigen = taal === "en" && post.heeftEngels ? lokaalPad("en", nl) : nl;

  // Merknaam erbij zolang de titel in Google (ongeveer 60 tekens) past.
  return metDelen({
    title: { absolute: titel.length <= 48 ? `${titel} | Specified` : titel },
    description: beschrijving,
    alternates: { canonical: eigen, languages: { "nl-BE": nl, en: lokaalPad("en", nl) } },
    openGraph: {
      type: "article",
      title: titel,
      description: beschrijving,
      url: `${SITE_URL}${eigen}`,
      publishedTime: post.publicatiedatum,
      images: post.coverUrl ? [{ url: post.coverUrl }] : undefined,
    },
    twitter: {
      card: post.coverUrl ? "summary_large_image" : "summary",
      title: titel,
      description: beschrijving,
      images: post.coverUrl ? [post.coverUrl] : undefined,
    },
  });
}

export default async function BlogArtikel({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const taal = await huidigeTaal();
  const [post, settings] = await Promise.all([getBlogPost(slug, taal), getSettings(taal)]);
  if (!post) notFound();

  // Gestructureerde data — helpt Google het artikel te begrijpen
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.titel,
    description: post.metaBeschrijving || post.samenvatting || undefined,
    image: post.coverUrl ? [post.coverUrl] : undefined,
    datePublished: post.publicatiedatum,
    author: post.auteurNaam
      ? { "@type": "Person", name: post.auteurNaam }
      : { "@type": "Organization", name: settings.naam || "Specified" },
    publisher: { "@type": "Organization", "@id": `${SITE_URL}/#organisatie`, name: settings.naam || "Specified" },
    mainEntityOfPage: `${SITE_URL}${lokaalPad(post.heeftEngels ? taal : "nl", `/blog/${post.slug}`)}`,
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLdTekst(
            kruimelpad([
              ["Specified", lokaalPad(taal, "/")],
              ["Blog", lokaalPad(taal, "/blog")],
              [post.titel, lokaalPad(post.heeftEngels ? taal : "nl", `/blog/${post.slug}`)],
            ]),
          ),
        }}
      />
      <Nav />
      <main id="inhoud">
        <ArtikelWeergave post={post} taal={taal} />
      </main>
      <Footer linkedin={settings.linkedin} footerTekst={settings.footer_tekst} />
    </>
  );
}
