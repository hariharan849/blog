import Link from "next/link";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="narrow hero">
      <h1>Page not found</h1>
      <p className="muted">
        The post or page you&apos;re looking for doesn&apos;t exist. Try the <Link href="/search">search</Link>, the{" "}
        <Link href="/projects">projects</Link> or the <Link href="/daily/lessons">lessons</Link>.
      </p>
      <Link href="/" className="button">
        ← Back to Home
      </Link>
    </div>
  );
}
