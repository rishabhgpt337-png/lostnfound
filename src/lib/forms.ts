import type { FieldErrors } from "./validation";

export interface DuplicateRef {
  id: string;
  title: string;
  location: string;
  occurredOn: string;
  createdAt: string;
}

export interface ActionState {
  error?: string;
  success?: string;
  fieldErrors?: FieldErrors;
  values?: Record<string, string>;
  duplicates?: DuplicateRef[];
}
