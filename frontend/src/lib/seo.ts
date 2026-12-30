import type { Metadata } from "next";

/**
 * Canonical address for a page, so filtered or shared URLs count as one page in search engines.
 * Repeats the RSS link because a page's `alternates` replaces the one in the root layout.
 */
export const canonical = (path: string): NonNullable<Metadata["alternates"]> => ({
  canonical: path,
  types: { "application/rss+xml": "/rss.xml" },
});
