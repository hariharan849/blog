/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The Discord /add endpoint reads the lesson files to spot links that already have a lesson.
  outputFileTracingIncludes: { "/api/discord": ["./content/lessons/**"] },
  experimental: {
    // Screenshots for the roadmap proof log are uploaded through a server action
    // (resized in the browser first). Stays under Vercel's 4.5 MB request limit.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
