"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { createItemAction } from "@/app/actions/items";
import { CATEGORIES, MAX_IMAGE_BYTES } from "@/lib/constants";
import type { ActionState } from "@/lib/forms";
import { Icon } from "./Icon";
import { SubmitButton } from "./Buttons";
import { Alert, FieldError } from "./ui";

const initialState: ActionState = {};

export function ReportForm({ type }: { type: "Lost" | "Found" }) {
  const [state, formAction] = useActionState(createItemAction, initialState);
  const [preview, setPreview] = useState<{ url: string; name: string; size: number } | null>(null);
  const previewUrl = useRef<string | null>(null);
  const isLost = type === "Lost";
  const values = state.values ?? {};

  useEffect(() => {
    return () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    };
  }, []);

  // React resets an uncontrolled form after a server action runs. When the
  // action echoes the submitted values back (validation, duplicate warning),
  // remount the fields with those defaults so the student does not lose their
  // draft. The file input cannot be restored, so the preview is cleared too.
  const formKey = state.values
    ? Object.values(state.values).map((value) => value ?? "").join("\u0001")
    : "initial";
  const hasFeedback = Boolean(state.values || state.error || state.success);

  useEffect(() => {
    if (!hasFeedback) return;
    if (previewUrl.current) {
      URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = null;
    }
    setPreview(null);
  }, [hasFeedback, formKey]);

  function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (previewUrl.current) {
      URL.revokeObjectURL(previewUrl.current);
      previewUrl.current = null;
    }
    if (!file) {
      setPreview(null);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setPreview(null);
      event.target.value = "";
      return;
    }
    const url = URL.createObjectURL(file);
    previewUrl.current = url;
    setPreview({ url, name: file.name, size: file.size });
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <form action={formAction} className="form-card" encType="multipart/form-data" noValidate key={formKey}>
      <div className="form-head">
        <div className="row" style={{ justifyContent: "space-between", gap: 8 }}>
          <span className={`chip ${isLost ? "chip-lost" : "chip-found"}`}>
            {isLost ? "Lost item report" : "Found item report"}
          </span>
          <Link href={isLost ? "/report/found" : "/report/lost"} className="link-quiet small">
            {isLost ? "Found something instead?" : "Lost something instead?"}
          </Link>
        </div>
        <h1>{isLost ? "Report something you lost" : "Report something you found"}</h1>
        <p>
          {isLost
            ? "Give enough detail that whoever finds it can recognise it — but keep one identifying mark private so you can verify a match."
            : "Tell us what you found and where it is now. You decide who gets it back; contact details are shared only after a claim is approved."}
        </p>
      </div>

      <div className="form-body">
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}

        {state.duplicates && state.duplicates.length > 0 ? (
          <div className="alert alert-warn" role="alert">
            <Icon name="alert" size={16} />
            <div>
              <strong>Similar reports already exist.</strong> Open one below to check whether it is
              the same item before posting a duplicate.
              <ul className="duplicate-list">
                {state.duplicates.map((duplicate) => (
                  <li key={duplicate.id}>
                    <Link href={`/items/${duplicate.id}`} className="link-quiet">
                      {duplicate.title}
                    </Link>
                    <span className="muted">
                      {duplicate.location} · {duplicate.occurredOn}
                    </span>
                  </li>
                ))}
              </ul>
              <label className="checkbox" style={{ marginTop: 12 }}>
                <input type="checkbox" name="force" value="1" />
                <span>
                  This is a different item — post my report anyway. (If you chose a photo, please
                  select it again before submitting.)
                </span>
              </label>
            </div>
          </div>
        ) : null}

        <input type="hidden" name="type" value={type} />
        <div className="hp-field" aria-hidden="true">
          <label htmlFor={`${type}-website`}>Website</label>
          <input id={`${type}-website`} type="text" name="website" tabIndex={-1} autoComplete="off" />
        </div>

        <div className="field">
          <label className="label" htmlFor={`${type}-title`}>
            <span>
              Item name <span className="req">*</span>
            </span>
          </label>
          <input
            id={`${type}-title`}
            className="input"
            name="title"
            type="text"
            required
            minLength={4}
            maxLength={90}
            defaultValue={values.title ?? ""}
            placeholder={
              isLost ? "e.g. Black leather wallet with a stitched corner" : "e.g. Blue Milton water bottle"
            }
            aria-invalid={state.fieldErrors?.title ? true : undefined}
          />
          <FieldError>{state.fieldErrors?.title}</FieldError>
        </div>

        <div className="field-row">
          <div className="field">
            <label className="label" htmlFor={`${type}-category`}>
              <span>
                Category <span className="req">*</span>
              </span>
            </label>
            <select
              id={`${type}-category`}
              className="select"
              name="category"
              required
              defaultValue={values.category ?? ""}
              aria-invalid={state.fieldErrors?.category ? true : undefined}
            >
              <option value="">Choose a category</option>
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <FieldError>{state.fieldErrors?.category}</FieldError>
          </div>

          <div className="field">
            <label className="label" htmlFor={`${type}-date`}>
              <span>
                {isLost ? "Date lost" : "Date found"} <span className="req">*</span>
              </span>
            </label>
            <input
              id={`${type}-date`}
              className="input"
              type="date"
              name="occurredOn"
              required
              max={today}
              defaultValue={values.occurredOn ?? ""}
              aria-invalid={state.fieldErrors?.occurredOn ? true : undefined}
            />
            <FieldError>{state.fieldErrors?.occurredOn}</FieldError>
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor={`${type}-location`}>
            <span>
              {isLost ? "Where did you last see it?" : "Where did you find it?"}{" "}
              <span className="req">*</span>
            </span>
          </label>
          <input
            id={`${type}-location`}
            className="input"
            name="location"
            type="text"
            required
            minLength={3}
            maxLength={120}
            defaultValue={values.location ?? ""}
            placeholder="e.g. Library reading room, 2nd floor"
            aria-invalid={state.fieldErrors?.location ? true : undefined}
          />
          <span className="hint">Be specific — room, floor, or nearby landmark.</span>
          <FieldError>{state.fieldErrors?.location}</FieldError>
        </div>

        <div className="field">
          <label className="label" htmlFor={`${type}-description`}>
            <span>
              Description <span className="req">*</span>
            </span>
          </label>
          <textarea
            id={`${type}-description`}
            className="textarea"
            name="description"
            required
            minLength={20}
            maxLength={1200}
            defaultValue={values.description ?? ""}
            placeholder={
              isLost
                ? "Colour, brand, size, contents, scratches, stickers…"
                : "Condition, colour, any identifying marks — and where the item is being kept now."
            }
            aria-invalid={state.fieldErrors?.description ? true : undefined}
          />
          <span className="hint">
            20–1200 characters. Do not include ID numbers, bank details, or passwords.
          </span>
          <FieldError>{state.fieldErrors?.description}</FieldError>
        </div>

        <div className="field">
          <label className="label" htmlFor={`${type}-secret`}>
            <span>{isLost ? "Private identifying detail (optional)" : "Detail held back (optional)"}</span>
          </label>
          <input
            id={`${type}-secret`}
            className="input"
            name="secretDetail"
            type="text"
            maxLength={200}
            defaultValue={values.secretDetail ?? ""}
            placeholder={
              isLost ? "e.g. My name is written inside the inner pocket" : "e.g. A red sticker under the lid"
            }
            aria-invalid={state.fieldErrors?.secretDetail ? true : undefined}
          />
          <span className="hint">
            Never shown on the public listing. Use it to confirm the right person before handing the
            item over.
          </span>
          <FieldError>{state.fieldErrors?.secretDetail}</FieldError>
        </div>

        <div className="field">
          <label className="label" htmlFor={`${type}-image`}>
            <span>Photo (optional, up to 4 MB)</span>
          </label>
          <div className="upload-box">
            <input
              id={`${type}-image`}
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFile}
              aria-invalid={state.fieldErrors?.image ? true : undefined}
            />
            <span className="hint" style={{ display: "block", marginTop: 8 }}>
              A clear photo significantly improves the chance of a match. JPG, PNG, WebP or GIF.
            </span>
            {preview ? (
              <div className="preview">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={preview.url} alt="Selected photo preview" />
                <div className="small muted">
                  {preview.name}
                  <br />
                  {Math.round(preview.size / 1024)} KB
                </div>
              </div>
            ) : null}
          </div>
          <FieldError>{state.fieldErrors?.image}</FieldError>
        </div>

        <label className="checkbox">
          <input type="checkbox" required name="agree" value="1" />
          <span>
            This report is accurate, I have the right to post these details, and I agree to the{" "}
            <Link href="/guidelines" className="link-quiet">
              claim and safety guidelines
            </Link>
            .
          </span>
        </label>

        <div className="form-actions">
          <span className="form-note">
            Reports are reviewed by a moderator before they appear publicly. You can track the status
            from your dashboard.
          </span>
          <SubmitButton pendingText="Posting report…" icon="plus">
            Post {type.toLowerCase()} report
          </SubmitButton>
        </div>
      </div>
    </form>
  );
}
