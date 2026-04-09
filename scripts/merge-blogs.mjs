/**
 * Merge Script
 * Reads generated-posts.json and merges with existing posts in src/lib/blog/posts.ts
 * Run: node scripts/merge-blogs.mjs
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const generatedPath = path.join(__dirname, "generated-posts.json");
const postsPath = path.join(__dirname, "../src/lib/blog/posts.ts");

if (!fs.existsSync(generatedPath)) {
  console.error("❌ generated-posts.json not found. Run generate-blogs.mjs first.");
  process.exit(1);
}

const generated = JSON.parse(fs.readFileSync(generatedPath, "utf8"));

// Read existing posts.ts to extract existing slugs (avoid duplicates)
const existingSource = fs.readFileSync(postsPath, "utf8");
const existingSlugs = new Set();
const slugMatches = existingSource.matchAll(/slug:\s*["']([^"']+)["']/g);
for (const m of slugMatches) existingSlugs.add(m[1]);

const newPosts = generated.filter((p) => !existingSlugs.has(p.slug));
console.log(`Adding ${newPosts.length} new posts (skipping ${generated.length - newPosts.length} duplicates)`);

if (newPosts.length === 0) {
  console.log("✅ Nothing to add — all posts already exist in posts.ts");
  process.exit(0);
}

// Build TypeScript entries
const tsEntries = newPosts.map((p) => {
  const contentStr = p.content
    .map((s) => `      {\n        heading: ${JSON.stringify(s.heading)},\n        body: ${JSON.stringify(s.body)},\n      }`)
    .join(",\n");

  return `  {
    slug: ${JSON.stringify(p.slug)},
    title: ${JSON.stringify(p.title)},
    description: ${JSON.stringify(p.description)},
    category: ${JSON.stringify(p.category)},
    readTime: ${JSON.stringify(p.readTime)},
    publishedAt: ${JSON.stringify(p.publishedAt)},
    imageUrl: ${JSON.stringify(p.imageUrl)},
    author: ${JSON.stringify(p.author)},
    content: [
${contentStr}
    ],
  }`;
}).join(",\n");

// Insert before the closing ]; of blogPosts array
const insertMarker = "];\n\nexport function getPostBySlug";
if (!existingSource.includes(insertMarker)) {
  console.error("❌ Could not find insertion point in posts.ts. Check the file structure.");
  process.exit(1);
}

const updated = existingSource.replace(
  insertMarker,
  `,\n${tsEntries},\n${insertMarker}`
);

// Backup existing file
fs.writeFileSync(postsPath + ".bak", existingSource);
fs.writeFileSync(postsPath, updated);

console.log(`✅ Merged ${newPosts.length} posts into src/lib/blog/posts.ts`);
console.log(`   Backup saved to posts.ts.bak`);
console.log(`\nPost count breakdown:`);

// Count categories
const all = [...Array.from(existingSlugs).map(s => ({category:'existing'})), ...newPosts];
const cats = {};
newPosts.forEach(p => { cats[p.category] = (cats[p.category]||0)+1; });
Object.entries(cats).forEach(([cat, n]) => console.log(`   ${cat}: ${n}`));
console.log(`\nRun: npm run build   to verify everything compiles`);
