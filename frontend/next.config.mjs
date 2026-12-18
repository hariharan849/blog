/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // The Discord /add endpoint reads the lesson files to spot links that already have a lesson.
  outputFileTracingIncludes: { "/api/discord": ["./content/lessons/**"] },
};

export default nextConfig;
