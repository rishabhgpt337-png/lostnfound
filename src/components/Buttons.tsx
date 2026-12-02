"use client";

import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "./Icon";

export function SubmitButton({
  children,
  pendingText,
  className = "btn btn-primary",
  icon,
  confirmMessage,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
  icon?: IconName;
  confirmMessage?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(event) => {
        if (confirmMessage && !window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
      {pending ? (
        <>
          <span className="spinner" aria-hidden="true" />
          {pendingText ?? "Working…"}
        </>
      ) : (
        <>
          {icon ? <Icon name={icon} size={15} /> : null}
          {children}
        </>
      )}
    </button>
  );
}

export function ConfirmButton({
  children,
  confirmMessage,
  className = "btn btn-danger-outline btn-sm",
}: {
  children: React.ReactNode;
  confirmMessage: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(event) => {
        if (!window.confirm(confirmMessage)) event.preventDefault();
      }}
    >
      {pending ? "Working…" : children}
    </button>
  );
}
