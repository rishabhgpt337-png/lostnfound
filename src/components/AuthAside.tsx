import { Icon } from "@/components/Icon";

const RULES = [
  {
    icon: "shield" as const,
    title: "Privacy by default",
    text: "Your email and phone number are never shown on a public listing. They are shared only after a claim is approved.",
  },
  {
    icon: "check" as const,
    title: "Verified ownership",
    text: "Claims include a detail only the owner would know, reviewed by the finder and a moderator before any handover.",
  },
  {
    icon: "inbox" as const,
    title: "One clear record",
    text: "Track every report and claim from a single dashboard, and mark items recovered when they are back with their owner.",
  },
  {
    icon: "users" as const,
    title: "A moderated registry",
    text: "Every listing is reviewed before it goes live, so the gallery stays useful instead of becoming a noticeboard of spam.",
  },
];

export function AuthAside({
  title,
  intro,
  footer,
}: {
  title: string;
  intro: string;
  footer?: React.ReactNode;
}) {
  return (
    <aside className="auth-aside">
      <span className="eyebrow">Why sign in</span>
      <h2 style={{ marginTop: 12 }}>{title}</h2>
      <p className="page-sub" style={{ marginTop: 10 }}>
        {intro}
      </p>

      <ul className="rules">
        {RULES.map((rule) => (
          <li key={rule.title}>
            <Icon name={rule.icon} size={17} />
            <div>
              <strong>{rule.title}</strong>
              {rule.text}
            </div>
          </li>
        ))}
      </ul>

      {footer ? (
        <p className="hint" style={{ marginTop: 18 }}>
          {footer}
        </p>
      ) : null}
    </aside>
  );
}
