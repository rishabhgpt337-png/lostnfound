import { CATEGORIES, isCategory } from "./constants";

export type FieldErrors = Record<string, string>;

export interface ItemInput {
  type: "Lost" | "Found";
  title: string;
  category: string;
  description: string;
  secretDetail: string;
  location: string;
  occurredOn: string;
}

export interface ItemValidationResult {
  ok: boolean;
  errors: FieldErrors;
  value: ItemInput;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\r\n/g, "\n").trim().slice(0, maxLength);
}

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function validateEmail(email: string): string | null {
  if (!email) return "Enter your college email address.";
  if (email.length > 200) return "That email address is too long.";
  if (!EMAIL_RE.test(email)) return "Enter a valid email address, for example name@college.edu.";
  return null;
}

export function validateName(name: string): string | null {
  if (name.length < 2) return "Enter your full name.";
  if (name.length > 80) return "Keep your name under 80 characters.";
  if (!/^[\p{L}\p{M}][\p{L}\p{M}.' -]*$/u.test(name)) {
    return "Use letters, spaces, apostrophes and hyphens only.";
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters.";
  if (password.length > 128) return "Keep your password under 128 characters.";
  if (!/[A-Za-z]/.test(password)) return "Include at least one letter.";
  if (!/[0-9]/.test(password)) return "Include at least one number.";
  return null;
}

export function validatePhone(phone: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) {
    return "Enter a contact number with 10–15 digits, or leave it blank.";
  }
  return null;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d+]/g, "").slice(0, 20);
}

export function validateItem(input: ItemInput ): ItemValidationResult {
  const errors: FieldErrors = {};

  if (input.type !== "Lost" && input.type !== "Found") {
    errors.type = "Choose whether the item was lost or found.";
  }
  if (input.title.length < 4) {
    errors.title = "Give the item a short, specific title (at least 4 characters).";
  } else if (input.title.length > 90) {
    errors.title = "Keep the title under 90 characters.";
  }
  if (!isCategory(input.category)) {
    errors.category = "Choose a category.";
  }
  if (input.location.length < 3) {
    errors.location = "Tell us where the item was lost or found.";
  } else if (input.location.length > 120) {
    errors.location = "Keep the location under 120 characters.";
  }
  if (input.description.length < 20) {
    errors.description = "Add a little more detail (at least 20 characters).";
  } else if (input.description.length > 1200) {
    errors.description = "Keep the description under 1200 characters.";
  }
  if (input.secretDetail.length > 200) {
    errors.secretDetail = "Keep the private detail under 200 characters.";
  }
  if (!DATE_RE.test(input.occurredOn)) {
    errors.occurredOn = "Choose the date you lost or found the item.";
  } else {
    const parsed = new Date(`${input.occurredOn}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
      errors.occurredOn = "That date is not valid.";
    } else {
      const today = new Date();
      const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
      if (parsed.getTime() > todayUtc) {
        errors.occurredOn = "The date cannot be in the future.";
      }
      const earliest = todayUtc - 1000 * 60 * 60 * 24 * 365 * 3;
      if (parsed.getTime() < earliest) {
        errors.occurredOn = "Choose a date within the last three years.";
      }
    }
  }

  return { ok: Object.keys(errors).length === 0, errors, value: input };
}

export function parseItemForm(formData: FormData): ItemInput {
  return {
    type: formData.get("type") === "Found" ? "Found" : "Lost",
    title: cleanText(formData.get("title"), 90),
    category: cleanText(formData.get("category"), 40),
    description: cleanText(formData.get("description"), 1200),
    secretDetail: cleanText(formData.get("secretDetail"), 200),
    location: cleanText(formData.get("location"), 120),
    occurredOn: cleanText(formData.get("occurredOn"), 10),
  };
}

export interface ClaimInput {
  message: string;
  proof: string;
}

export function parseClaimForm(formData: FormData): {
  input: ClaimInput;
  errors: FieldErrors;
} {
  const message = cleanText(formData.get("message"), 600);
  const proof = cleanText(formData.get("proof"), 400);
  const errors: FieldErrors = {};
  if (message.length < 15) {
    errors.message = "Describe how you can tell this is your item (at least 15 characters).";
  }
  if (proof.length < 5) {
    errors.proof = "Add one detail that only the owner would know.";
  }
  return { input: { message, proof }, errors };
}

export function isValidCategoryList(): string {
  return CATEGORIES.join(", ");
}
