import { toolPages } from "@/lib/tools/paths";
import { PUBLIC_ORIGIN } from "@/lib/public-url";
import { getAllPosts } from "@/lib/blog/posts";
import { getAllDestinationCodes } from "@/lib/destinations/content";
import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = PUBLIC_ORIGIN;

  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl + "/", changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/explore`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/destinations`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/blog`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${baseUrl}/nepal`, changeFrequency: "weekly", priority: 0.95 },
    { url: `${baseUrl}/pricing`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${baseUrl}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];

  const destinationPages: MetadataRoute.Sitemap = getAllDestinationCodes().map((code) => ({
    url: `${baseUrl}/destinations/${code.toLowerCase()}`,

    changeFrequency: "monthly",
    priority: 0.85,
  }));

  const blogPosts: MetadataRoute.Sitemap = getAllPosts().map((post) => ({
    url: `${baseUrl}/blog/${post.slug}`,
    lastModified: new Date(post.publishedAt),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  return [...staticPages, ...toolPages.map(path => ({ url: baseUrl + path })), ...destinationPages, ...blogPosts];
}
