import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { pushToast } from "../components/toastBus";
import { ApiRequestError, resetPasswordWithToken } from "../services/auth.client";
import { isStrongPassword } from "../utils/password";

export default function ResetPasswordConfirm() {
  const navigate = useNavigate();
  const { token = "" } = useParams<{ token: string }>();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!token) {
      pushToast({
        id: "reset-missing-token",
        text: "Reset link is invalid or expired. Request a new one.",
        level: "error",
      });
      return;
    }

    if (password !== confirm) {
      pushToast({
        id: "reset-password-mismatch",
        text: "Passwords do not match.",
        level: "error",
      });
      return;
    }

    if (!isStrongPassword(password)) {
      pushToast({
        id: "reset-password-weak",
        text: "Password must include upper, lower, number, and symbol, and be at least 8 characters.",
        level: "error",
      });
      return;
    }

    setLoading(true);
    try {
      await resetPasswordWithToken(token, password);
      pushToast({
        id: "reset-password-success",
        text: "Your password has been updated. Please sign in with the new password.",
      });
      navigate("/login", { replace: true });
    } catch (error) {
      const message =
        error instanceof ApiRequestError
          ? error.message
          : "We were unable to reset the password. Try again or request a new link.";
      pushToast({
        id: "reset-password-error",
        text: message,
        level: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  if (!token) {
    return (
      <div className="auth-page">
        <div className="card" style={{ maxWidth: 420, margin: "3rem auto", padding: "2.5rem" }}>
          <h2 style={{ marginBottom: "0.5rem" }}>Reset password</h2>
          <p className="muted" style={{ marginBottom: "1.5rem", lineHeight: 1.5 }}>
            This reset link is invalid or has expired. Please request a new link to continue.
          </p>
          <Link className="form_button button submit" to="/reset-password">
            Request new reset link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="card" style={{ maxWidth: 420, margin: "3rem auto", padding: "2.5rem" }}>
        <h2 style={{ marginBottom: "0.5rem" }}>Set a new password</h2>
        <p className="muted" style={{ marginBottom: "1.5rem", lineHeight: 1.5 }}>
          Enter a new password for your MeetingMonitor account. Choose a strong password that you
          have not used before.
        </p>

        <form onSubmit={handleSubmit} className="form" style={{ gap: 16 }}>
          <label className="form_span" style={{ textAlign: "left" }}>
            New password
            <input
              type="password"
              className="form_input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              disabled={loading}
            />
          </label>
          <label className="form_span" style={{ textAlign: "left" }}>
            Confirm password
            <input
              type="password"
              className="form_input"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              autoComplete="new-password"
              disabled={loading}
            />
          </label>
          <button className="form_button button submit" type="submit" disabled={loading}>
            {loading ? "Resetting..." : "Update password"}
          </button>
        </form>

        <p className="form_span" style={{ marginTop: 24, textAlign: "center" }}>
          Remembered it?{" "}
          <Link to="/login" style={{ color: "#1a73e8" }}>
            Sign in instead
          </Link>
        </p>
      </div>
    </div>
  );
}
