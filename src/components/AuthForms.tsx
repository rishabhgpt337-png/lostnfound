"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction, registerAction } from "@/app/actions/auth";
import type { ActionState } from "@/lib/forms";
import { SubmitButton } from "./Buttons";
import { Alert, FieldError } from "./ui";

const initialState: ActionState = {};

export function LoginForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="form-card">
      <div className="form-head">
        <span className="chip chip-neutral">Student sign in</span>
        <h1>Welcome back</h1>
        <p>Use the email address you registered with. Sessions last seven days on this device.</p>
      </div>
      <div className="form-body">
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {next ? <input type="hidden" name="next" value={next} /> : null}

        <div className="field">
          <label className="label" htmlFor="login-email">
            College email
          </label>
          <input
            id="login-email"
            className="input"
            type="email"
            name="email"
            autoComplete="email"
            required
            defaultValue={state.values?.email ?? ""}
            placeholder="name@college.edu"
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="login-password">
            Password
          </label>
          <input
            id="login-password"
            className="input"
            type="password"
            name="password"
            autoComplete="current-password"
            required
          />
        </div>

        <div className="form-actions" style={{ borderTop: 0, paddingTop: 0 }}>
          <span className="form-note">
            New here?{" "}
            <Link href="/register" className="link-quiet">
              Create an account
            </Link>
          </span>
          <SubmitButton pendingText="Signing in…">Sign in</SubmitButton>
        </div>
      </div>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, formAction] = useActionState(registerAction, initialState);

  return (
    <form action={formAction} className="form-card">
      <div className="form-head">
        <span className="chip chip-found">New account</span>
        <h1>Create your account</h1>
        <p>
          One account per student. You keep full control of your contact details — they are never
          shown on public listings.
        </p>
      </div>
      <div className="form-body">
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {next ? <input type="hidden" name="next" value={next} /> : null}
        <div className="hp-field" aria-hidden="true">
          <label htmlFor="reg-website">Website</label>
          <input id="reg-website" type="text" name="website" tabIndex={-1} autoComplete="off" />
        </div>

        <div className="field">
          <label className="label" htmlFor="reg-name">
            Full name
          </label>
          <input
            id="reg-name"
            className="input"
            name="name"
            autoComplete="name"
            required
            maxLength={80}
            defaultValue={state.values?.name ?? ""}
            placeholder="e.g. Ananya Deshpande"
            aria-invalid={state.fieldErrors?.name ? true : undefined}
          />
          <FieldError>{state.fieldErrors?.name}</FieldError>
        </div>

        <div className="field">
          <label className="label" htmlFor="reg-email">
            College email
          </label>
          <input
            id="reg-email"
            className="input"
            type="email"
            name="email"
            autoComplete="email"
            required
            defaultValue={state.values?.email ?? ""}
            placeholder="name@college.edu"
            aria-invalid={state.fieldErrors?.email ? true : undefined}
          />
          <span className="hint">
            Used only for sign-in and claim notifications. It is never displayed publicly.
          </span>
          <FieldError>{state.fieldErrors?.email}</FieldError>
        </div>

        <div className="field">
          <label className="label" htmlFor="reg-department">
            Course / department <span className="muted">(optional)</span>
          </label>
          <input
            id="reg-department"
            className="input"
            name="department"
            maxLength={60}
            defaultValue={state.values?.department ?? ""}
            placeholder="e.g. BSc IT — Second year"
          />
          <FieldError>{state.fieldErrors?.department}</FieldError>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor="reg-password">
              Password
            </label>
            <input
              id="reg-password"
              className="input"
              type="password"
              name="password"
              autoComplete="new-password"
              required
              minLength={8}
              aria-invalid={state.fieldErrors?.password ? true : undefined}
            />
            <span className="hint">At least 8 characters, with a letter and a number.</span>
            <FieldError>{state.fieldErrors?.password}</FieldError>
          </div>
          <div className="field">
            <label className="label" htmlFor="reg-confirm">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              className="input"
              type="password"
              name="confirmPassword"
              autoComplete="new-password"
              required
              minLength={8}
              aria-invalid={state.fieldErrors?.confirmPassword ? true : undefined}
            />
            <FieldError>{state.fieldErrors?.confirmPassword}</FieldError>
          </div>
        </div>

        <div className="form-actions" style={{ borderTop: 0, paddingTop: 0 }}>
          <span className="form-note">
            Already registered?{" "}
            <Link href="/login" className="link-quiet">
              Sign in
            </Link>
          </span>
          <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
        </div>
      </div>
    </form>
  );
}
