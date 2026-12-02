"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap-narrow" style={{ padding: "80px 24px", textAlign: "center" }}>
      <span className="eyebrow" style={{ justifyContent: "center" }}>
        Something went wrong
      </span>
      <h1 className="page-title" style={{ marginTop: 14 }}>
        We could not load this page
      </h1>
      <p className="page-sub" style={{ margin: "10px auto 24px" }}>
        This is usually temporary. Try again — if it keeps happening, contact the student office.
      </p>
      <button type="button" className="btn btn-primary" onClick={() => reset()}>
        Try again
      </button>
    </div>
  );
}
