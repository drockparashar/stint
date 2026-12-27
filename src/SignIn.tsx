import { DEFAULT_MIN_PASSWORD_LENGTH } from "@convex-dev/auth/methods/username-password";
import {
  SignInWithUsernamePasswordResult,
  SignUpWithUsernamePasswordResult,
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { ConvexError } from "convex/values";
import { FormEvent, useState } from "react";

import { api } from "../convex/_generated/api";
import { TagArt } from "./TagArt";
import { firstBlock } from "./firstBlock";

type UserError = Extract<
  SignInWithUsernamePasswordResult | SignUpWithUsernamePasswordResult,
  { status: "error" }
>["userError"];

function errorText(error: UserError) {
  switch (error.error) {
    case "USER_NOT_FOUND":
    case "INVALID_CREDENTIALS":
      return "Wrong username or passcode.";
    case "RATE_LIMITED":
      return `Too many attempts. Try again in ${Math.ceil(error.retryAfterMs / 1000)} seconds.`;
    case "USERNAME_TAKEN":
      return "That username is taken.";
    case "USERNAME_TOO_SHORT":
      return `The username needs at least ${error.minimumLength} characters.`;
    case "USERNAME_TOO_LONG":
      return `The username can have at most ${error.maximumLength} characters.`;
    case "USERNAME_HAS_SURROUNDING_WHITESPACE":
      return "The username cannot start or end with a space.";
    case "USERNAME_HAS_INVALID_CHARACTERS":
      return "The username has characters that are not allowed.";
    case "PASSWORD_TOO_SHORT":
      return `The passcode needs at least ${error.minimumLength} characters.`;
    case "PASSWORD_TOO_LONG":
      return `The passcode can have at most ${error.maximumLength} characters.`;
    case "PASSWORD_HAS_SURROUNDING_WHITESPACE":
      return "The passcode cannot start or end with a space.";
    case "PASSWORD_TOO_COMMON":
      return "That passcode is too common. Choose a different one.";
    case "OTHER_ERROR":
      if (error.cause instanceof ConvexError && error.cause.data === "SIGN_UPS_CLOSED") {
        return "New accounts are closed.";
      }
      console.error(error.cause);
      return "Something went wrong. Try again.";
  }
}

export function SignIn({ isNew }: { isNew: boolean }) {
  const { signIn, pending: isSigningIn } = useSignInWithUsernamePassword(api.auth);
  const { signUp, pending: isSigningUp } = useSignUpWithUsernamePassword(api.auth);
  const [isShown, setIsShown] = useState(false);
  const [error, setError] = useState("");
  const waiting = firstBlock();
  const isPending = isSigningIn || isSigningUp;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const credentials = { username: String(data.get("username")), password: String(data.get("password")) };
    setError("");
    const result = await (isNew ? signUp : signIn)(credentials);
    if (result.status === "error") setError(errorText(result.userError));
  };

  return (
    <main className="gate">
      {/* Always a dark picture beside a light form, in both themes */}
      <div data-theme="dark">
        <TagArt showWeek />
      </div>
      <form data-theme="light" onSubmit={handleSubmit}>
        <div>
          <h1>
            <a href="#/">Stint</a>
          </h1>
          {waiting ? (
            <p>
              “{waiting.title}” is ready. {isNew ? "Create an account" : "Sign in"} to start it.
            </p>
          ) : (
            <p>Your blocks and your habits, in one place.</p>
          )}
        </div>
        <nav aria-label="Account">
          <a href="#/login" aria-current={isNew ? undefined : "page"} onClick={() => setError("")}>
            Sign in
          </a>
          <a href="#/signup" aria-current={isNew ? "page" : undefined} onClick={() => setError("")}>
            New account
          </a>
        </nav>
        {/* Static ids help password managers */}
        <label>
          Username
          <input id="username" name="username" required autoFocus autoComplete="username" autoCapitalize="none" />
        </label>
        <div className="secret">
          <label>
            Passcode
            <input
              id="password"
              name="password"
              type={isShown ? "text" : "password"}
              required
              minLength={isNew ? DEFAULT_MIN_PASSWORD_LENGTH : undefined}
              autoComplete={isNew ? "new-password" : "current-password"}
              aria-describedby={isNew ? "passcode-rule" : undefined}
            />
          </label>
          <button type="button" className="ghost" aria-label={`${isShown ? "Hide" : "Show"} passcode`} onClick={() => setIsShown(!isShown)}>
            {isShown ? "Hide" : "Show"}
          </button>
        </div>
        {isNew && (
          <p id="passcode-rule" className="dim">
            Use at least {DEFAULT_MIN_PASSWORD_LENGTH} characters. There is no reset email, so keep it safe.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <button className="big" disabled={isPending}>{isNew ? "Create account" : "Sign in"}</button>
      </form>
    </main>
  );
}
