"use client";

import { useActionState, useState } from "react";
import { loginAction } from "@/app/panel/login/actions";
import { PasswordInput } from "@/components/ui/PasswordInput";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, undefined);
  // Held in state, not left to the DOM: React resets a form's fields after every action, which
  // blanked both boxes on a wrong password. The values never leave the browser except in the post.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <form action={formAction} className="flex w-full max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1">
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="border-input bg-background text-foreground placeholder:text-muted-foreground focus:ring-ring rounded-md border px-3 py-2 text-sm focus:ring-2 focus:outline-none"
        />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="password" className="text-sm font-medium">
          Password
        </label>
        <PasswordInput id="password" name="password" autoComplete="current-password" required value={password} onChange={setPassword} />
      </div>
      {state?.error && <p role="alert" className="text-destructive text-sm">{state.error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
