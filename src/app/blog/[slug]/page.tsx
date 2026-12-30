import { publicUrl } from "@/lib/public-url";
import { PUBLIC_ORIGIN } from "@/lib/public-url";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { getPostBySlug, getAllPosts } from "@/lib/blog/posts";
import { POST_FAQS } from "@/lib/blog/faqs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PublicConversionStrip, PublicTrustBar } from "@/components/public/public-conversion";
import { ArrowLeft, Clock, Sparkles, ChevronDown } from "lucide-react";
import type { Metadata } from "next";

// ─── Static generation for all blog posts ────────────

export const dynamicParams = false;

export function generateStaticParams() {
  return getAllPosts().map((post) => ({ slug: post.slug }));
}

// ─── Dynamic SEO metadata ────────────────────────────

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return { title: "Post Not Found" };

  return {
    title: post.title,
    description: post.description,
    alternates: { canonical: publicUrl(`/blog/${slug}`) },
    openGraph: {
      url: publicUrl(`/blog/${slug}`),
      title: `${post.title} | SnapTrip`,
      description: post.description,
      type: "article",
      publishedTime: post.publishedAt,
      authors: [post.author],
      images: [{ url: post.imageUrl, width: 1200, height: 630 }],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.description,
      images: [post.imageUrl],
    },
  };
}

// ─── Page Component ──────────────────────────────────

const NEPAL_SLUGS = [
  "visit-nepal-guide",
  "nepal-everest-base-camp-trek-guide",
  "nepal-annapurna-circuit-guide",
  "nepal-kathmandu-travel-guide",
  "nepal-pokhara-travel-guide",
  "nepal-trekking-permits-costs-guide",
  "nepal-best-time-to-visit",
  "nepal-altitude-sickness-guide",
  "nepal-tsum-valley-trek-guide",
  "nepal-rara-lake-trek-guide",
  "nepal-kanchenjunga-base-camp-guide",
  "nepal-manaslu-circuit-guide",
  "nepal-dolpo-circuit-guide",
  "nepal-annapurna-base-camp-guide",
  "nepal-mardi-himal-trek-guide",
  "nepal-gokyo-lakes-trek-guide",
  "nepal-three-passes-trek-guide",
  "nepal-poon-hill-trek-guide",
];

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const faqs = POST_FAQS[slug] ?? [];
  const baseUrl = PUBLIC_ORIGIN;

  // JSON-LD: Article schema
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.description,
    image: publicUrl(post.imageUrl),
    datePublished: post.publishedAt,
    dateModified: post.publishedAt,
    author: { "@type": "Organization", name: "SnapTrip", url: baseUrl },
    publisher: {
      "@type": "Organization",
      name: "SnapTrip",
      url: baseUrl,
      logo: { "@type": "ImageObject", url: `${baseUrl}/icons/icon-512.png` },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": `${baseUrl}/blog/${slug}` },
  };

  // JSON-LD: Speakable schema — tells Google/AI assistants which content to read aloud / cite
  const speakableSchema = post.quickAnswer ? {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "speakable": {
      "@type": "SpeakableSpecification",
      "cssSelector": [".quick-answer-box"],
    },
    "url": `${baseUrl}/blog/${slug}`,
  } : null;

  // JSON-LD: FAQ schema (only when FAQs exist)
  const faqSchema = faqs.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.q,
      acceptedAnswer: { "@type": "Answer", text: faq.a },
    })),
  } : null;

  const isNepalPost = NEPAL_SLUGS.includes(slug);
  const allPosts = getAllPosts().filter((p) => p.slug !== slug);

  // For Nepal posts: show other Nepal guides first, then generic related
  const nepalGuides = isNepalPost
    ? allPosts.filter((p) => NEPAL_SLUGS.includes(p.slug))
    : [];
  const related = isNepalPost
    ? allPosts.filter((p) => !NEPAL_SLUGS.includes(p.slug)).slice(0, 3)
    : allPosts.slice(0, 3);

  return (
    <div className="min-h-screen bg-white">
      {/* JSON-LD structured data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      {faqSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}
      {speakableSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(speakableSchema) }}
        />
      )}

      {/* Hero image */}
      <div className="relative h-64 md:h-96 bg-slate-100">
        <Image
          src={post.imageUrl}
          alt={post.title}
          fill
          className="object-cover"
          sizes="100vw"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 mx-auto max-w-3xl px-4 pb-8">
          <Badge className="mb-3 bg-white/90 text-slate-700 backdrop-blur-sm">
            {post.category}
          </Badge>
          <h1 className="text-3xl md:text-4xl font-bold text-white leading-tight drop-shadow-lg">
            {post.title}
          </h1>
          <div className="mt-3 flex items-center gap-4 text-sm text-white/80">
            <span>{post.author}</span>
            <span>
              {new Date(post.publishedAt).toLocaleDateString("en-US", {
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {post.readTime}
            </span>
          </div>
        </div>
      </div>

      {/* Article body */}
      <article className="mx-auto max-w-3xl px-4 py-10">
        <Link href="/blog">
          <Button variant="ghost" size="sm" className="mb-6 -ml-2 text-slate-600">
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            All posts
          </Button>
        </Link>

        <p className="text-lg text-slate-600 leading-relaxed mb-8 font-medium">
          {post.description}
        </p>

        {post.slug==="family-travel-guide-2026" && <Link className="mb-6 inline-block font-semibold text-blue-800 underline" href="/family-vacation-cost-calculator">Check your family budget with room rates and child costs</Link>}
        {/* Quick Answer box — structured for AI citation (Perplexity, Claude, ChatGPT) */}
        {post.quickAnswer && (
          <div className="quick-answer-box mb-8 rounded-xl border-l-4 border-blue-500 bg-blue-50 px-5 py-4">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600 mb-1.5">Quick Answer</p>
            <p className="text-slate-800 leading-relaxed font-medium text-sm">{post.quickAnswer}</p>
          </div>
        )}

        <div className="mb-10">
          <PublicConversionStrip
            title={isNepalPost ? "Explore the Nepal route directory" : "Want this guide as a real itinerary?"}
            description={isNepalPost ? "Check route duration, difficulty and season. Confirm fitness, costs and permit requirements locally." : "Generate a personalized day-by-day trip from this idea with budget, hotels, restaurants, and timing."}
            primaryHref={isNepalPost ? "/nepal#quiz" : "/snap-trip"}
            primaryLabel={isNepalPost ? "View Nepal routes" : "Generate itinerary free"}
            secondaryHref={isNepalPost ? "/trek" : "/inspire"}
            secondaryLabel={isNepalPost ? "Compare treks" : "Find my best trip"}
            variant={isNepalPost ? "emerald" : "blue"}
          />
        </div>

        <div className="space-y-8">
          {post.content.map((section, i) => (
            <section key={i}>
              <h2 className="text-xl md:text-2xl font-bold text-slate-900 mb-3">
                {section.heading}
              </h2>
              <p className="text-slate-600 leading-relaxed">{section.body}</p>
            </section>
          ))}
        </div>

        {/* FAQ Section — shown when FAQs exist */}
        {faqs.length > 0 && (
          <div className="mt-12">
            <h2 className="text-2xl font-bold text-slate-900 mb-6">
              Frequently Asked Questions
            </h2>
            <div className="space-y-3">
              {faqs.map((faq, i) => (
                <details key={i} className="group rounded-xl border border-slate-200 bg-slate-50 open:bg-white open:shadow-sm transition-all">
                  <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-semibold text-slate-900 hover:text-blue-600 transition-colors">
                    {faq.q}
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-600 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {faq.a}
                  </div>
                </details>
              ))}
            </div>
          </div>
        )}

        {/* CTA — context-aware for Nepal posts */}
        {isNepalPost ? (
          <div className="mt-12 rounded-2xl bg-gradient-to-r from-slate-900 to-emerald-900 p-8 text-center relative overflow-hidden">
            <div className="relative z-10">
              <span className="inline-block bg-emerald-800 text-white text-xs font-bold px-3 py-1 rounded-full mb-4">Nepal guides</span>
              <h3 className="text-xl font-bold text-white">
                Explore Nepal route guides
              </h3>
              <p className="mt-2 text-slate-300 max-w-md mx-auto text-sm">
                Review route examples by duration and season. Confirm fitness requirements, altitude and current permit fees with a local guide.
              </p>
              <Link href="/trek" className="inline-block mt-5">
                <Button size="lg" className="bg-emerald-800 hover:bg-emerald-600 text-white font-semibold">
                  <Sparkles className="mr-2 h-4 w-4" />
                  Review Nepal route examples
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-12 rounded-2xl bg-gradient-to-r from-blue-50 to-violet-50 border p-8 text-center">
            <Sparkles className="mx-auto mb-3 h-8 w-8 text-violet-500" />
            <h3 className="text-xl font-bold text-slate-900">
              Ready to plan your trip?
            </h3>
            <p className="mt-2 text-slate-600 max-w-md mx-auto">
              SnapTrip generates personalized itineraries with budgets, hotels,
              and day-by-day activities.
            </p>
            <Link href="/dashboard" className="inline-block mt-5">
              <Button size="lg">
                <Sparkles className="mr-2 h-4 w-4" />
                Plan My Trip Free
              </Button>
            </Link>
          </div>
        )}
        <div className="mt-8">
          <PublicTrustBar />
        </div>
      </article>

      {/* Nepal internal links — shown on all Nepal posts */}
      {isNepalPost && nepalGuides.length > 0 && (
        <div className="border-t border-emerald-100 bg-emerald-50">
          <div className="mx-auto max-w-6xl px-4 py-10">
            <div className="flex items-center gap-2 mb-6">
              <span className="text-emerald-800 text-lg">🏔️</span>
              <h3 className="text-lg font-bold text-slate-900">Complete Nepal Trekking Guide</h3>
              <span className="text-xs text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full font-medium">{nepalGuides.length} more guides</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {nepalGuides.map((g) => (
                <Link key={g.slug} href={`/blog/${g.slug}`}>
                  <div className="group flex items-center gap-3 rounded-xl border border-emerald-200 bg-white p-3.5 transition-all hover:shadow-md hover:border-emerald-400">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      <Image src={g.imageUrl} alt={g.title} fill className="object-cover" sizes="56px" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-slate-900 group-hover:text-emerald-700 transition-colors line-clamp-2 leading-snug">
                        {g.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">{g.readTime}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Related posts */}
      {related.length > 0 && (
        <div className="border-t bg-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-12">
            <h3 className="text-xl font-bold text-slate-900 mb-6">
              More from the blog
            </h3>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <Link key={r.slug} href={`/blog/${r.slug}`}>
                  <div className="group flex gap-4 rounded-xl border bg-white p-4 transition-all hover:shadow-md">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                      <Image
                        src={r.imageUrl}
                        alt={r.title}
                        fill
                        className="object-cover"
                        sizes="80px"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2">
                        {r.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {r.readTime}
                      </p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
