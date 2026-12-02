"use client";

import { useActionState } from "react";
import { updateProfileAction } from "@/app/actions/auth";
import type { ActionState } from "@/lib/forms";
import type { SessionUser } from "@/lib/types";
import { SubmitButton } from "./Buttons";
import { Alert, FieldError } from "./ui";

const initialState: ActionState = {};

export function UpdateProfileForm({ user }: { user: SessionUser }) {
  const [state, formAction] = useActionState(updateProfileAction, initialState);
  const values = state.values ?? {};

  return (
    <form action={formAction} className="stack">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}

      <div className="field">
        <label className="label" htmlFor="account-name">
          Full name
        </label>
        <input
          id="account-name"
          className="input"
          name="name"
          required
          maxLength={80}
          defaultValue={values.name ?? user.name}
          aria-invalid={state.fieldErrors?.name ? true : undefined}
        />
        <FieldError>{state.fieldErrors?.name}</FieldError>
      </div>

      <div className="field">
        <label className="label" htmlFor="account-department">
          Course / department
        </label>
        <input
          id="account-department"
          className="input"
          name="department"
          maxLength={60}
          defaultValue={values.department ?? user.department}
          placeholder="e.g. BSc IT — Second year"
        />
        <FieldError>{state.fieldErrors?.department}</FieldError>
      </div>

      <div className="field">
        <label className="label" htmlFor="account-phone">
          Phone number <span className="muted">(optional)</span>
        </label>
        <input
          id="account-phone"
          className="input"
          name="phone"
          type="tel"
          maxLength={20}
          defaultValue={values.phone ?? user.phone}
          placeholder="Shown only to an approved claimant"
          aria-invalid={state.fieldErrors?.phone ? true : undefined}
        />
        <span className="hint">
          Used only to arrange a handover after a claim is approved. Never shown publicly.
        </span>
        <FieldError>{state.fieldErrors?.phone}</FieldError>
      </div>

      <div className="form-actions">
        <span className="form-note">Email: {user.email}</span>
        <SubmitButton pendingText="Saving…">Save contact details</SubmitButton>
      </div>
    </form>
  );
}
