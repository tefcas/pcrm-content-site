"use client";

import { useState, type FormEvent } from "react";
import { NEWSLETTER_MESSAGES } from "@/lib/newsletter";

type State = "idle" | "submitting" | "success" | "error";

export interface NewsletterFormProps {
  consentText: string;
  privacyHref: string | null;
  successText: string;
}

export default function NewsletterForm({ consentText, privacyHref, successText }: NewsletterFormProps) {
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "submitting") return; // 중복 클릭 방지
    const form = e.currentTarget;
    const fd = new FormData(form);

    setState("submitting");
    setMessage("");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: fd.get("email"),
          consent: fd.get("consent") === "on",
          website: fd.get("website") ?? "",
        }),
      });
      const data: { error?: unknown } = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState("error");
        setMessage(typeof data.error === "string" ? data.error : NEWSLETTER_MESSAGES.retry);
        return;
      }
      setState("success");
      setMessage(successText);
      form.reset();
    } catch {
      setState("error");
      setMessage(NEWSLETTER_MESSAGES.retry);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="newsletter-email" className="sr-only">
          이메일 주소
        </label>
        <input
          id="newsletter-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="이메일 주소"
          className="flex-1 rounded-ui border border-line bg-card px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted"
        />
        <button
          type="submit"
          disabled={state === "submitting"}
          className="rounded-ui bg-primary px-5 py-2.5 text-sm font-bold text-card hover:bg-primary-dark disabled:opacity-60"
        >
          {state === "submitting" ? "보내는 중" : "구독하기"}
        </button>
      </div>
      {/* 허니팟 — 사람에게 보이지 않고 키보드 초점도 가지 않음 */}
      <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <label className="flex items-start gap-2 text-xs leading-relaxed text-ink-sub">
        <input name="consent" type="checkbox" required className="mt-0.5" />
        <span>
          {consentText}
          {privacyHref && (
            <>
              {" "}
              <a href={privacyHref} className="underline hover:text-primary">
                개인정보처리방침
              </a>
            </>
          )}
        </span>
      </label>
      <p role="status" aria-live="polite" className={`min-h-5 text-sm ${state === "error" ? "text-error" : "text-success"}`}>
        {message}
      </p>
    </form>
  );
}
