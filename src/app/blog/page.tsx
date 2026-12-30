import { publicUrl } from "@/lib/public-url";
import { getAllPosts } from "@/lib/blog/posts";
import { BlogIndexClient } from "@/components/public/blog-index-client";
import { BookOpen } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Travel Blog",
  description:
    "Travel guides, destination tips, budget hacks, and trip planning advice from SnapTrip. Plan smarter, travel better.",
  alternates: { canonical: publicUrl(`/blog`) },
  openGraph: {
    url: publicUrl(`/blog`),
    title: "Travel Blog | SnapTrip",
    description:
      "Travel guides, destination tips, budget hacks, and trip planning advice.",
  },
};

export default function BlogPage() {
  const posts = getAllPosts();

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
      <BlogIndexClient posts={posts} />
    </div>
  );
}
