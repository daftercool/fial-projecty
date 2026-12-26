import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // These read files or use Node APIs at run time, so they stay outside the bundle.
  serverExternalPackages: ["pg", "unpdf", "mammoth"],
  // The laws, the word vectors and the migrations are read from disk on start.
  outputFileTracingIncludes: { "/*": ["./corpus/*", "./drizzle/**/*"] },
};

export default nextConfig;
