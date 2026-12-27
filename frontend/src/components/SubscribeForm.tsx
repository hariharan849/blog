import { feedConfigured } from "@/lib/feed";
import { SITE_URL } from "@/lib/format";
import EmailForm from "./EmailForm";

/** Email sign-up once the backend is connected (FEED_API_URL); until then, a way to follow by RSS. */
export default function SubscribeForm({ compact = false }: { compact?: boolean }) {
  if (feedConfigured) return <EmailForm compact={compact} />;
  return (
    <section id="subscribe" className={`card subscribe${compact ? " subscribe-compact" : ""}`} aria-labelledby="subscribe-title">
      <div className="card-body">
        <h3 id="subscribe-title" className="subscribe-title">
          Follow new lessons by RSS
        </h3>
        <p className="muted subscribe-lead">Paste this address into any feed reader to get new lessons and posts.</p>
        <p className="subscribe-feed">
          <a href="/rss.xml">{`${SITE_URL}/rss.xml`}</a>
        </p>
      </div>
    </section>
  );
}
