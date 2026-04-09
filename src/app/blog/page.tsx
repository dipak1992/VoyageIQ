import Link from "next/link";
import Image from "next/image";
import { getAllPosts } from "@/lib/blog/posts";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Clock, BookOpen } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Travel Blog",
  description:
    "Travel guides, destination tips, budget hacks, and trip planning advice from SnapTrip. Plan smarter, travel better.",
  openGraph: {
    title: "Travel Blog | SnapTrip",
    description:
      "Travel guides, destination tips, budget hacks, and trip planning advice.",
  },
};

export default function BlogPage() {
  const posts = getAllPosts();
  const featured = posts[0];
  const rest = posts.slice(1);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      {/* Hero */}
      <div className="bg-gradient-to-br from-blue-600 via-violet-600 to-pink-600 text-white">
        <div className="mx-auto max-w-6xl px-4 py-14 text-center">
          <div className="flex items-center justify-center gap-2 mb-3">
            <BookOpen className="h-8 w-8" />
            <h1 className="text-3xl md:text-4xl font-bold">Travel Blog</h1>
          </div>
          <p className="text-white/80 max-w-lg mx-auto">
            Destination guides, budget tips, and travel planning advice to help
            you explore the world smarter.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10">
        {/* Featured post */}
        {featured && (
          <Link href={`/blog/${featured.slug}`} className="block mb-12">
            <Card className="group overflow-hidden transition-all hover:shadow-xl">
              <div className="grid md:grid-cols-2">
                <div className="relative h-64 md:h-auto overflow-hidden bg-slate-100">
                  <Image
                    src={featured.imageUrl}
                    alt={featured.title}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width: 768px) 100vw, 50vw"
                    priority
                  />
                </div>
                <div className="p-6 md:p-10 flex flex-col justify-center">
                  <Badge variant="secondary" className="w-fit mb-3">
                    {featured.category}
                  </Badge>
                  <h2 className="text-2xl md:text-3xl font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                    {featured.title}
                  </h2>
                  <p className="mt-3 text-slate-500 leading-relaxed">
                    {featured.description}
                  </p>
                  <div className="mt-4 flex items-center gap-4 text-sm text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {featured.readTime}
                    </span>
                    <span>
                      {new Date(featured.publishedAt).toLocaleDateString(
                        "en-US",
                        { month: "long", day: "numeric", year: "numeric" }
                      )}
                    </span>
                  </div>
                </div>
              </div>
            </Card>
          </Link>
        )}

        {/* Post grid */}
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((post) => (
            <Link key={post.slug} href={`/blog/${post.slug}`}>
              <Card className="group overflow-hidden h-full transition-all hover:shadow-lg hover:-translate-y-1">
                <div className="relative h-48 overflow-hidden bg-slate-100">
                  <Image
                    src={post.imageUrl}
                    alt={post.title}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  />
                  <Badge className="absolute top-3 left-3 bg-white/90 text-slate-700 text-xs backdrop-blur-sm">
                    {post.category}
                  </Badge>
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2">
                    {post.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-500 line-clamp-2">
                    {post.description}
                  </p>
                  <div className="mt-3 flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {post.readTime}
                    </span>
                    <span>
                      {new Date(post.publishedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
