import { useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { pushToast } from "../components/toastBus";
import type { RegisterPayload } from "../services/auth.client";
import { ApiRequestError } from "../services/auth.client";
import { isStrongPassword } from "../utils/password";
import "./FancyLogin.css";

type LocationState = {
  from?: { pathname: string };
};

type SignUpForm = {
  fullname: string;
  username: string;
  email: string;
  password: string;
};

type SignInForm = {
  email: string;
  password: string;
  remember: boolean;
};

function LoadingOverlay() {
  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="spinner" />
      <p>Processing...</p>
    </div>
  );
}

/** ↓↓↓ Security question options ↓↓↓ */
const SECURITY_QUESTIONS = [
  "Your favorite color?",
  "Your birth city?",
  "Your first pet’s name?",
  "Your mother’s maiden name?",
  "Your favorite teacher’s name?",
  "The name of your elementary school?",
  "Your favorite movie?",
  "Your favorite sport?",
  "Your best friend in childhood?",
  "The model of your first car?",
];

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, register } = useAuth();

  const [loading, setLoading] = useState(false);
  const [isSignIn, setIsSignIn] = useState(true);
  const [signUpForm, setSignUpForm] = useState<SignUpForm>({
    fullname: "",
    username: "",
    email: "",
    password: "",
  });

  // 初始值设为 ""，用于显示占位项
  const [sq1Q, setSq1Q] = useState("");
  const [sq1A, setSq1A] = useState("");
  const [sq2Q, setSq2Q] = useState("");
  const [sq2A, setSq2A] = useState("");

  const [signInForm, setSignInForm] = useState<SignInForm>({
    email: "",
    password: "",
    remember: true,
  });

  const from =
    (location.state as LocationState | undefined)?.from?.pathname ?? "/dashboard";

  function toggleMode() {
    setIsSignIn((prev) => !prev);
  }

  function handleSignUpChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    setSignUpForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleSignInChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value, type, checked } = event.target as HTMLInputElement;
    if (type === "checkbox") {
      setSignInForm((prev) => ({ ...prev, remember: checked }));
    } else {
      setSignInForm((prev) => ({ ...prev, [name]: value }));
    }
  }

  async function handleSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fullname = signUpForm.fullname.trim();
    const username = signUpForm.username.trim();
    const email = signUpForm.email.trim().toLowerCase();
    const password = signUpForm.password;

    if (!fullname || !username || !email || !password) {
      pushToast({
        id: "signup-missing",
        text: "Please complete all required fields.",
        level: "error",
      });
      return;
    }

    if (!isStrongPassword(password)) {
      pushToast({
        id: "signup-password",
        text: "Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.",
        level: "error",
      });
      return;
    }

    // 新增：必须选择两道题
    if (!sq1Q || !sq2Q) {
      pushToast({
        id: "signup-secqs-select",
        text: "Please choose both security questions.",
        level: "error",
      });
      return;
    }

    if (!sq1A.trim() || !sq2A.trim()) {
      pushToast({
        id: "signup-secqs",
        text: "Please answer both security questions.",
        level: "error",
      });
      return;
    }

    const payload: RegisterPayload = {
      fullname,
      username,
      email,
      password,
      secqs: [
        { question: sq1Q.trim(), answer: sq1A.trim() },
        { question: sq2Q.trim(), answer: sq2A.trim() },
      ],
    };

    try {
      setLoading(true);
      const user = await register(payload);
      if (user.state === "pending") {
        pushToast({
          id: "signup-pending",
          text: "Account created. Please verify your email to activate it.",
        });
      } else {
        pushToast({ id: "signup-ok", text: "Account created" });
      }
      navigate(from, { replace: true });
    } catch (error) {
      const message =
        error instanceof ApiRequestError ? error.message : "Registration failed";
      pushToast({ id: "signup-err", text: message, level: "error" });
    } finally {
      setLoading(false);
    }
  }

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!signInForm.email || !signInForm.password) {
      pushToast({
        id: "signin-missing",
        text: "Enter your email and password to continue.",
        level: "error",
      });
      return;
    }
    try {
      setLoading(true);
      const user = await login(
        signInForm.email.trim().toLowerCase(),
        signInForm.password,
        { remember: signInForm.remember }
      );
      if (user.state === "pending") {
        pushToast({
          id: "signin-pending",
          text: "Your account is pending verification. Please check your email.",
        });
      } else {
        pushToast({ id: "signin-ok", text: "Signed in successfully" });
      }
      navigate(from, { replace: true });
    } catch (error) {
      const message =
        error instanceof ApiRequestError ? error.message : "Authentication failed";
      pushToast({ id: "signin-err", text: message, level: "error" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-root">
      {loading ? <LoadingOverlay /> : null}

      <div className="glass-effect" />
      <div className="corner-circle-left-bottom" />
      <div className="corner-circle-right-bottom" />
      <div className="corner-circle-left-top" />
      <div className="corner-circle-right-top" />

      <div className="exam-title">MeetingMonitor</div>

      <div className="shell">
        <div
          className={`container a-container ${isSignIn ? "is-txl" : ""}`}
          id="a-container"
        >
          {!isSignIn ? (
            <form className="form" id="a-form" onSubmit={handleSignUp}>
              <h2 className="form_title title">Create Account</h2>
              <span className="form_span">
                Sign up with your work email to get daily meeting insights.
              </span>
              <input
                type="text"
                className="form_input"
                name="fullname"
                placeholder="Full name"
                value={signUpForm.fullname}
                onChange={handleSignUpChange}
                autoComplete="name"
                disabled={loading}
              />
              <input
                type="text"
                className="form_input"
                name="username"
                placeholder="Username"
                value={signUpForm.username}
                onChange={handleSignUpChange}
                autoComplete="username"
                disabled={loading}
              />
              <input
                type="email"
                className="form_input"
                name="email"
                placeholder="Gmail"
                value={signUpForm.email}
                onChange={handleSignUpChange}
                autoComplete="email"
                disabled={loading}
              />
              <input
                type="password"
                className="form_input"
                name="password"
                placeholder="Create a password"
                value={signUpForm.password}
                onChange={handleSignUpChange}
                autoComplete="new-password"
                disabled={loading}
              />

              {/* Security Question 1 - dropdown with placeholder */}
              <select
                className="form_input"
                value={sq1Q}
                onChange={(e) => setSq1Q(e.target.value)}
                disabled={loading}
                aria-label="Security question 1"
              >
                <option value="" disabled hidden>
                  Security Question 1
                </option>
                {SECURITY_QUESTIONS.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>

              <input
                type="text"
                className="form_input"
                placeholder="Answer 1"
                value={sq1A}
                onChange={(event) => setSq1A(event.target.value)}
                disabled={loading}
              />

              {/* Security Question 2 - dropdown with placeholder */}
              <select
                className="form_input"
                value={sq2Q}
                onChange={(e) => setSq2Q(e.target.value)}
                disabled={loading}
                aria-label="Security question 2"
              >
                <option value="" disabled hidden>
                  Security Question 2
                </option>
                {SECURITY_QUESTIONS.map((q) => (
                  <option key={q} value={q}>
                    {q}
                  </option>
                ))}
              </select>

              <input
                type="text"
                className="form_input"
                placeholder="Answer 2"
                value={sq2A}
                onChange={(event) => setSq2A(event.target.value)}
                disabled={loading}
              />
              <button className="form_button button submit" type="submit" disabled={loading}>
                Create account
              </button>
            </form>
          ) : null}
        </div>

        <div
          className={`container b-container ${isSignIn ? "is-txl is-z" : ""}`}
          id="b-container"
        >
          {isSignIn ? (
            <form className="form" id="b-form" onSubmit={handleSignIn}>
              <h2 className="form_title title">Sign In</h2>
              <span className="form_span">
                Sign in to review meeting summaries and follow action items.
              </span>
              <input
                type="email"
                className="form_input"
                name="email"
                placeholder="Gmail"
                value={signInForm.email}
                onChange={handleSignInChange}
                autoComplete="email"
                disabled={loading}
              />
              <input
                type="password"
                className="form_input"
                name="password"
                placeholder="Password"
                value={signInForm.password}
                onChange={handleSignInChange}
                autoComplete="current-password"
                disabled={loading}
              />
              <label
                className="form_span"
                style={{ marginTop: 12, display: "flex", alignItems: "center", gap: 8 }}
              >
                <input
                  type="checkbox"
                  name="remember"
                  checked={signInForm.remember}
                  onChange={handleSignInChange}
                  disabled={loading}
                />
                Remember me
              </label>
              <button className="form_button button submit" type="submit" disabled={loading}>
                Sign in
              </button>
              <p className="form_span" style={{ marginTop: 16, textAlign: "center" }}>
                <Link to="/reset-password" style={{ color: "#1a73e8" }}>
                  Forgot password?
                </Link>
              </p>
            </form>
          ) : null}
        </div>

        <div className={`switch ${isSignIn ? "is-txr is-gx" : ""}`} id="switch-cnt">
          <div className={`switch_circle ${isSignIn ? "is-txr" : ""}`} />
          <div className={`switch_circle switch_circle-t ${isSignIn ? "is-txr" : ""}`} />

          <div className={`switch_container ${isSignIn ? "" : "is-hidden"}`} id="switch-c1">
            <h2 className="switch_title title">New to MeetingMonitor?</h2>
            <p className="switch_description description">
              Create an account to capture the story behind every meeting and keep stakeholders aligned.
            </p>
            <button
              className="switch_button button switch-btn"
              onClick={toggleMode}
              type="button"
              disabled={loading}
            >
              Create account
            </button>
          </div>

          <div className={`switch_container ${isSignIn ? "is-hidden" : ""}`} id="switch-c2">
            <h2 className="switch_title title">Already onboard?</h2>
            <p className="switch_description description">
              Sign in to review recent meeting summaries and follow up on action items.
            </p>
            <button
              className="switch_button button switch-btn"
              onClick={toggleMode}
              type="button"
              disabled={loading}
            >
              Sign in
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
