import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { pushToast } from "../components/toastBus";
import { ApiRequestError, requestPasswordReset } from "../services/auth.client";

export default function ResetPasswordRequest() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      pushToast({ id: "reset-email-required", text: "Please enter the email you used to register.", level: "error" });
      return;
    }

    setLoading(true);
    try {
      const result = await requestPasswordReset(trimmedEmail);
      if (result.token) {
        pushToast({
          id: "reset-token-ready",
          text: "Reset token verified. Set a new password now.",
        });
        navigate(`/reset-password/${encodeURIComponent(result.token)}`, { replace: true });
      } else {
        pushToast({
          id: "reset-email-sent",
          text: "If that email exists, a reset link or code has been sent.",
        });
      }
    } catch (error) {
      const message =
        error instanceof ApiRequestError
          ? error.message
          : "We could not start the reset right now. Please try again.";
      pushToast({ id: "reset-request-failed", text: message, level: "error" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="card" style={{ maxWidth: 420, margin: "3rem auto", padding: "2.5rem" }}>
        <h2 style={{ marginBottom: "0.5rem" }}>Forgot password</h2>
        <p className="muted" style={{ marginBottom: "1.5rem", lineHeight: 1.5 }}>
          Enter the email linked to your account and we&apos;ll send instructions to reset your password.
        </p>

        <form onSubmit={handleSubmit} className="form" style={{ gap: 16 }}>
          <label className="form_span" style={{ textAlign: "left" }}>
            Gmail
            <input
              type="email"
              className="form_input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              disabled={loading}
            />
          </label>

          <button className="form_button button submit" type="submit" disabled={loading}>
            {loading ? "Sending..." : "Send reset instructions"}
          </button>
        </form>

        <p className="form_span" style={{ marginTop: 24, textAlign: "center" }}>
          Remember your password?{" "}
          <Link to="/login" style={{ color: "#1a73e8" }}>
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
