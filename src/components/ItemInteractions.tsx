"use client";

import { useActionState } from "react";
import { submitClaimAction } from "@/app/actions/claims";
import { flagItemAction } from "@/app/actions/items";
import { FLAG_REASONS } from "@/lib/constants";
import type { ActionState } from "@/lib/forms";
import { SubmitButton } from "./Buttons";
import { Alert, FieldError } from "./ui";

const initialState: ActionState = {};

export function ClaimForm({ itemId }: { itemId: string }) {
  const [state, formAction] = useActionState(submitClaimAction, initialState);

  if (state.success) {
    return <Alert tone="success">{state.success}</Alert>;
  }

  return (
    <form action={formAction} className="stack">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <input type="hidden" name="itemId" value={itemId} />
      <div className="field">
        <label className="label" htmlFor="claim-message">
          How do you know this is yours?
        </label>
        <textarea
          id="claim-message"
          className="textarea"
          name="message"
          required
          minLength={15}
          maxLength={600}
          defaultValue={state.values?.message ?? ""}
          placeholder="A short message to the finder: what it is, when you lost it, and anything useful for arranging a handover."
          aria-invalid={state.fieldErrors?.message ? true : undefined}
        />
        <FieldError>{state.fieldErrors?.message}</FieldError>
      </div>
      <div className="field">
        <label className="label" htmlFor="claim-proof">
          One detail only the owner would know
        </label>
        <input
          id="claim-proof"
          className="input"
          name="proof"
          type="text"
          required
          minLength={5}
          maxLength={400}
          defaultValue={state.values?.proof ?? ""}
          placeholder="e.g. My initials are scratched into the back"
          aria-invalid={state.fieldErrors?.proof ? true : undefined}
        />
        <span className="hint">
          This is shown only to the finder and a moderator — not on the public listing.
        </span>
        <FieldError>{state.fieldErrors?.proof}</FieldError>
      </div>
      <div className="form-actions" style={{ paddingTop: 4 }}>
        <span className="form-note">
          False claims are logged and can lead to your account being suspended.
        </span>
        <SubmitButton pendingText="Sending claim…">Send claim</SubmitButton>
      </div>
    </form>
  );
}

export function FlagForm({ itemId }: { itemId: string }) {
  const [state, formAction] = useActionState(flagItemAction, initialState);

  return (
    <details className="panel" style={{ overflow: "hidden" }}>
      <summary
        style={{
          cursor: "pointer",
          padding: "12px 14px",
          fontSize: 12.5,
          color: "var(--muted)",
          listStyle: "none",
        }}
      >
        Something wrong with this listing? Report it.
      </summary>
      <form action={formAction} className="stack" style={{ padding: "0 14px 14px" }}>
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}
        <input type="hidden" name="itemId" value={itemId} />
        <div className="field">
          <label className="label" htmlFor="flag-reason">
            Reason
          </label>
          <select id="flag-reason" className="select" name="reason" required>
            <option value="">Choose a reason</option>
            {FLAG_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {reason}
              </option>
            ))}
          </select>
          <FieldError>{state.fieldErrors?.reason}</FieldError>
        </div>
        <div className="field">
          <label className="label" htmlFor="flag-note">
            Note for the moderators <span className="muted">(optional)</span>
          </label>
          <input
            id="flag-note"
            className="input"
            name="note"
            maxLength={300}
            placeholder="Anything that helps us review this quickly"
          />
        </div>
        <SubmitButton className="btn btn-outline btn-sm" pendingText="Sending…">
          Send report
        </SubmitButton>
      </form>
    </details>
  );
}
