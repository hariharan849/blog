/**
 * Limits what a page may load, as a second line of defence behind the Markdown renderer.
 * Next.js puts its own data in inline scripts, hence 'unsafe-inline'. giscus.app is the comments
 * widget; article images come from Medium's CDNs, so images may come from any https host.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://giscus.app",
  "style-src 'self' 'unsafe-inline' https://giscus.app",
  "img-src 'self' https: data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-src https://giscus.app",
  "form-action 'self' https://github.com",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  // `next dev` needs eval for hot reload, so the policy applies to production builds only.
  ...(process.env.NODE_ENV === "production" ? [{ key: "Content-Security-Policy", value: csp }] : []),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
  // The Discord /add endpoint reads the lesson files to spot links that already have a lesson.
  outputFileTracingIncludes: { "/api/discord": ["./content/lessons/**"] },
  experimental: {
    // Screenshots for the roadmap proof log are uploaded through a server action
    // (resized in the browser first). Stays under Vercel's 4.5 MB request limit.
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
