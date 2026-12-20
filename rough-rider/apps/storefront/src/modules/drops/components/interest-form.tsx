"use client"

import { useActionState, useState } from "react"
import { InterestFormState, registerDropInterest } from "@lib/data/drops"

export default function InterestForm({ handle }: { handle: string }) {
  const [showPhone, setShowPhone] = useState(false)
  const [state, formAction, pending] = useActionState<InterestFormState, FormData>(
    registerDropInterest.bind(null, handle),
    { status: "idle" }
  )

  if (state.status === "success") {
    return (
      <div className="rr-card p-5 bg-bone" role="status">
        <p className="font-display uppercase tracking-wider text-lg">
          You&apos;re in
        </p>
        <p className="text-sm mt-1">{state.message}</p>
      </div>
    )
  }

  return (
    <form action={formAction} className="flex flex-col gap-3 w-full max-w-md">
      <label htmlFor="drop-email" className="sr-only">
        Email
      </label>
      <div className="flex flex-col xsmall:flex-row gap-2">
        <input
          id="drop-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@email.com"
          className="flex-1 border-2 border-ink bg-white px-4 py-3 text-base outline-none focus:border-saddle"
        />
        <button type="submit" className="rr-btn-saddle" disabled={pending}>
          {pending ? "Saving..." : "Notify me"}
        </button>
      </div>

      {showPhone ? (
        <div className="flex flex-col gap-2">
          <label htmlFor="drop-phone" className="text-xs font-semibold uppercase tracking-wider">
            Phone (optional)
          </label>
          <input
            id="drop-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+1 555 555 5555"
            className="border-2 border-ink bg-white px-4 py-2 text-base outline-none focus:border-saddle"
          />
          <label className="flex items-start gap-2 text-xs text-ink/80">
            <input type="checkbox" name="sms_opt_in" className="mt-0.5" />
            Text me when this drop goes live. Msg and data rates may apply. Reply
            STOP to opt out.
          </label>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowPhone(true)}
          className="text-xs underline self-start text-ink/70 hover:text-saddle"
        >
          Want a text too? Add your phone
        </button>
      )}

      {state.status === "error" && (
        <p className="text-sm text-red-700" role="alert">
          {state.message}
        </p>
      )}
      <p className="text-[11px] text-ink/60">
        We only email you about this drop. No spam.
      </p>
    </form>
  )
}
