import type { ChangeEvent, FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";
import SectionCard from "../components/SectionCard";
import { useAuth } from "../auth/useAuth";
import { pushToast } from "../components/toastBus";
import {
  ApiRequestError,
  checkPasswordStrength,
  requestPasswordReset,
  getSecurityQuestionsRequest,
} from "../services/auth.client";

type SecurityQA = { question: string; answer: string };

type PasswordStrengthState =
  | { status: "idle"; message?: string }
  | { status: "checking"; message?: string }
  | { status: "strong"; message?: string }
  | { status: "weak"; message?: string };

const PASSWORD_ERROR_MESSAGES: Record<string, string> = {
  WEAK_PASSWORD: "Password does not meet the security requirements.",
};

function getInitials(name?: string) {
  if (!name) return "MM";
  const tokens = name.trim().split(/\s+/).slice(0, 2);
  if (tokens.length === 0) return "MM";
  return tokens.map((token) => token.charAt(0).toUpperCase()).join("");
}

function statusLabel(state: "active" | "pending") {
  return state === "active" ? "Active" : "Pending verification";
}

function statusTone(state: "active" | "pending") {
  return state === "active" ? "status-chip status-chip--active" : "status-chip status-chip--pending";
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ProfileFormState = {
  fullname: string;
  username: string;
  email: string;
  organization: string;
};

export default function Profile() {
  const {
    user,
    resendVerification,
    logout,
    updateProfileDetails,
    updateSecurityQuestions,
    changePassword,
    deleteAccount,
  } = useAuth();

  const [sendingVerification, setSendingVerification] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [securityQuestions, setSecurityQuestions] = useState<string[]>(user?.securityQuestions ?? []);

  useEffect(() => {
    setSecurityQuestions(user?.securityQuestions ?? []);
  }, [user]);

  useEffect(() => {
    if (!user) {
      return;
    }
    let cancelled = false;
    getSecurityQuestionsRequest()
      .then((res) => {
        if (!cancelled && res.success) {
          setSecurityQuestions(res.secqs);
        }
      })
      .catch(() => {
        /* ignore; existing questions from user info will be used */
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const completionScore = useMemo(() => {
    if (!user) return 0;
    const checks = [
      Boolean(user.fullname),
      Boolean(user.email),
      user.state === "active",
      securityQuestions.length >= 2,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [user, securityQuestions]);

  const initialProfileForm = useMemo<ProfileFormState>(
    () => ({
      fullname: user?.fullname ?? "",
      username: user?.username ?? "",
      email: user?.email ?? "",
      organization: user?.organization ?? "",
    }),
    [user],
  );

  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState<ProfileFormState>(initialProfileForm);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const emailChanged = (profileForm.email ?? "").trim() !== (user?.email ?? "");

  useEffect(() => {
    setProfileForm(initialProfileForm);
  }, [initialProfileForm]);

  const initialIdentityForm = useMemo<SecurityQA[]>(() => {
    if (securityQuestions.length === 0) {
      return [];
    }
    return securityQuestions.map((question) => ({ question, answer: "" }));
  }, [securityQuestions]);

  const [identityForm, setIdentityForm] = useState<SecurityQA[]>(initialIdentityForm);
  const [identityError, setIdentityError] = useState<string | null>(null);

  useEffect(() => {
    setIdentityForm(initialIdentityForm);
  }, [initialIdentityForm]);

  const initialSecurityForm = useMemo<SecurityQA[]>(() => {
    if (securityQuestions.length === 0) {
      return [];
    }
    return securityQuestions.map((question) => ({ question, answer: "" }));
  }, [securityQuestions]);

  const [editingSecurity, setEditingSecurity] = useState(false);
  const [securityForm, setSecurityForm] = useState<SecurityQA[]>(initialSecurityForm);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [savingSecurity, setSavingSecurity] = useState(false);

  useEffect(() => {
    setSecurityForm(initialSecurityForm);
  }, [initialSecurityForm]);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordStrength, setPasswordStrength] = useState<PasswordStrengthState>({ status: "idle" });
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [changingPassword, setChangingPassword] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);

  const handleIdentityAnswerChange = (index: number, value: string) => {
    setIdentityForm((prev) => {
      if (index >= prev.length) return prev;
      const next = [...prev];
      next[index] = { ...next[index], answer: value };
      return next;
    });
    if (identityError) {
      setIdentityError(null);
    }
  };

const buildIdentityAnswers = () =>
  securityQuestions.map((question, index) => ({
    question,
    answer: identityForm[index]?.answer.trim() ?? "",
  }));

  const renderIdentityFields = (message: string) => {
    if (securityQuestions.length === 0) {
      return null;
    }
    return (
      <div className="profile-verification-block">
        <p className="profile-form__helper">{message}</p>
        <div className="profile-form__grid profile-form__grid--stacked">
          {identityForm.map((item, index) => (
            <label key={`${item.question}-${index}`}>
              <span>{item.question || `Question ${index + 1}`}</span>
              <input
                type="password"
                value={item.answer}
                onChange={(event) => handleIdentityAnswerChange(index, event.target.value)}
                placeholder="Enter your answer"
              />
            </label>
          ))}
        </div>
        {identityError && <div className="profile-form__error">{identityError}</div>}
      </div>
    );
  };

  useEffect(() => {
    const value = passwordForm.newPassword.trim();
    if (!value) {
      setPasswordStrength({ status: "idle" });
      return;
    }
    let cancelled = false;
    setPasswordStrength({ status: "checking", message: "Checking strength..." });
    checkPasswordStrength(value)
      .then((res) => {
        if (cancelled) return;
        if (res.success) {
          setPasswordStrength({ status: "strong", message: "Password looks good." });
        } else {
          const message = (res.error && PASSWORD_ERROR_MESSAGES[res.error]) || "Please choose a stronger password.";
          setPasswordStrength({ status: "weak", message });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPasswordStrength({ status: "weak", message: "Unable to check password strength right now." });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [passwordForm.newPassword]);

  if (!user) {
    return (
      <section className="profile-page">
        <div className="dashboard-placeholder">Loading profile...</div>
      </section>
    );
  }

  async function handleResendVerification() {
    try {
      setSendingVerification(true);
      await resendVerification();
      pushToast({ id: "profile-resend", text: "Verification email sent." });
    } catch (error) {
      const message =
        error instanceof ApiRequestError ? error.message : "Unable to send verification email.";
      pushToast({ id: "profile-resend-error", text: message, level: "error" });
    } finally {
      setSendingVerification(false);
    }
  }

  async function handleLogout() {
    try {
      setSigningOut(true);
      await logout();
      pushToast({ id: "profile-logout", text: "Signed out" });
    } catch {
      pushToast({ id: "profile-logout-error", text: "Failed to sign out", level: "error" });
    } finally {
      setSigningOut(false);
    }
  }

  const handleProfileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setProfileForm((prev) => ({ ...prev, [name]: value }));
  };

  async function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const fullname = profileForm.fullname.trim();
    const username = profileForm.username.trim();
    const email = profileForm.email.trim();
    const organization = profileForm.organization.trim();

    if (!fullname) {
      setProfileError("Full name cannot be empty.");
      return;
    }
    if (!username) {
      setProfileError("Username cannot be empty.");
      return;
    }
    if (!email) {
      setProfileError("Email cannot be empty.");
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      setProfileError("Please provide a valid email address.");
      return;
    }
    const hasChanges =
      fullname !== (user.fullname ?? "") ||
      username !== (user.username ?? "") ||
      email !== (user.email ?? "") ||
      organization !== (user.organization ?? "");
    if (!hasChanges) {
      setProfileError("No changes detected.");
      return;
    }
    setProfileError(null);
    const identityAnswers = buildIdentityAnswers();
    const requiresAnswers = securityQuestions.length > 0;
    if (requiresAnswers && identityAnswers.some(({ answer }) => !answer)) {
      const message = "Please provide your current security answers before updating profile details.";
      setProfileError(message);
      setIdentityError(message);
      return;
    }
    setIdentityError(null);
    try {
      setSavingProfile(true);
      await updateProfileDetails({
        fullname,
        username,
        email,
        organization,
        secqsAnswers: identityAnswers,
      });
      const emailChanged = email !== user.email;
      pushToast({
        id: "profile-save",
        text: emailChanged
          ? "Profile updated. Check your inbox to verify the new email."
          : "Profile updated successfully.",
      });
      setEditingProfile(false);
    } catch (error) {
      const message = error instanceof ApiRequestError ? error.message : "Unable to update profile.";
      setProfileError(message);
    } finally {
      setSavingProfile(false);
    }
  }

  const handleSecurityFieldChange = (index: number, key: keyof SecurityQA, value: string) => {
    setSecurityForm((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [key]: value };
      return next;
    });
  };

  async function handleSecuritySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextSecqs = securityForm.map(({ question, answer }) => ({
      question: question.trim(),
      answer: answer.trim(),
    }));

    if (nextSecqs.some(({ question, answer }) => !question || !answer)) {
      setSecurityError("Please provide both question and answer.");
      return;
    }

    const identityAnswers = buildIdentityAnswers();
    const requiresAnswers = securityQuestions.length > 0;
    if (requiresAnswers && identityAnswers.some(({ answer }) => !answer)) {
      const message = "Please provide your current security answers before updating them.";
      setSecurityError(message);
      setIdentityError(message);
      return;
    }

    setSecurityError(null);
    setIdentityError(null);
    try {
      setSavingSecurity(true);
      await updateSecurityQuestions({
        secqs: nextSecqs,
        secqsAnswers: identityAnswers,
      });
      pushToast({ id: "profile-security", text: "Security questions updated. Check your email to confirm." });
      setEditingSecurity(false);
      setSecurityQuestions(nextSecqs.map(({ question }) => question));
      const resetForm = nextSecqs.map(({ question }) => ({ question, answer: "" }));
      setSecurityForm(resetForm);
      setIdentityForm(resetForm);
    } catch (error) {
      const message = error instanceof ApiRequestError ? error.message : "Unable to update security questions.";
      setSecurityError(message);
    } finally {
      setSavingSecurity(false);
    }
  }

  const handlePasswordInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setPasswordForm((prev) => ({ ...prev, [name]: value }));
  };

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!passwordForm.currentPassword) {
      setPasswordError("Enter your current password.");
      return;
    }
    if (!passwordForm.newPassword || !passwordForm.confirmPassword) {
      setPasswordError("Enter and confirm your new password.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }
    if (passwordStrength.status === "weak") {
      setPasswordError(passwordStrength.message ?? "Please choose a stronger password.");
      return;
    }
    setPasswordError(null);
    const identityAnswers = buildIdentityAnswers();
    const requiresAnswers = securityQuestions.length > 0;
    if (requiresAnswers && identityAnswers.some(({ answer }) => !answer)) {
      const message = "Please provide your current security answers before updating your password.";
      setPasswordError(message);
      setIdentityError(message);
      return;
    }
    setIdentityError(null);
    try {
      setChangingPassword(true);
        await changePassword({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
          secqsAnswers: identityAnswers,
        });
        pushToast({ id: "profile-password", text: "Password updated successfully." });
        setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setPasswordStrength({ status: "idle" });
        setShowPasswordForm(false);
        setIdentityForm(initialIdentityForm);
        setIdentityError(null);
    } catch (error) {
      const message = error instanceof ApiRequestError ? error.message : "Unable to change password.";
      setPasswordError(message);
    } finally {
      setChangingPassword(false);
      }
    }

  async function handlePasswordResetRequest() {
    if (!user?.email) return;
    try {
      setSendingReset(true);
      await requestPasswordReset(user.email);
      pushToast({ id: "profile-reset", text: "Reset email sent. Check your inbox." });
    } catch (error) {
      const message =
        error instanceof ApiRequestError ? error.message : "Unable to send reset email right now.";
      pushToast({ id: "profile-reset-error", text: message, level: "error" });
    } finally {
      setSendingReset(false);
    }
  }

  async function handleDeleteAccount() {
    const identityAnswers = buildIdentityAnswers();
    const requiresAnswers = securityQuestions.length > 0;
    if (requiresAnswers && identityAnswers.some(({ answer }) => !answer)) {
      const message = "Please provide your current security answers before deleting your account.";
      setIdentityError(message);
      return;
    }
    setIdentityError(null);
    try {
      setDeletingAccount(true);
      await deleteAccount({ secqsAnswers: identityAnswers });
      pushToast({ id: "profile-delete", text: "Account deleted. Goodbye!" });
      setShowDeleteConfirm(false);
    } catch (error) {
      const message =
        error instanceof ApiRequestError ? error.message : "Unable to delete your account right now.";
      pushToast({ id: "profile-delete-error", text: message, level: "error" });
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <section className="profile-page">
      <div className="profile-hero">
        <div className="profile-hero__avatar">{getInitials(user.fullname || user.username)}</div>
        <div className="profile-hero__body">
          <h1>{user.fullname || user.username}</h1>
          <p>{user.email}</p>
          {user.organization ? <p className="profile-hero__org">{user.organization}</p> : null}
          <div className="profile-hero__meta">
            <span className={statusTone(user.state)}>{statusLabel(user.state)}</span>
            <span className="profile-hero__tag">Username · {user.username}</span>
            <span className="profile-hero__tag">User ID · {user.id}</span>
          </div>
        </div>
        <div className="profile-hero__completion">
          <div className="profile-completion-label">Profile completion</div>
          <div className="profile-completion-value">{completionScore}%</div>
          <div className="profile-completion-bar">
            <div className="profile-completion-bar__fill" style={{ width: `${completionScore}%` }} />
          </div>
        </div>
      </div>

      <div className="profile-grid">
        <SectionCard
          title="Account Overview"
          extra={
            !editingProfile ? (
              <button
                type="button"
                className="mm-text-button"
                onClick={() => {
                  setEditingProfile(true);
                  setIdentityError(null);
                  setIdentityForm(initialIdentityForm);
                }}
              >
                Edit details
              </button>
            ) : null
          }
        >
          {editingProfile ? (
            <form className="profile-form" onSubmit={handleProfileSubmit}>
              <div className="profile-form__grid">
                <label>
                  <span>Full name</span>
                  <input
                    name="fullname"
                    value={profileForm.fullname}
                    onChange={handleProfileInputChange}
                    placeholder="Your full name"
                  />
                </label>
                <label>
                  <span>Username</span>
                  <input
                    name="username"
                    value={profileForm.username}
                    onChange={handleProfileInputChange}
                    placeholder="Preferred username"
                  />
                </label>
                <label>
                  <span>Account email</span>
                  <input
                    type="email"
                    name="email"
                    value={profileForm.email}
                    onChange={handleProfileInputChange}
                    placeholder="you@example.com"
                  />
                  <p className="profile-form__helper">
                    {emailChanged
                      ? "We will send a verification link to the new email."
                      : "Used for sign-in and notifications."}
                  </p>
                </label>
                <label>
                  <span>Organization (optional)</span>
                  <input
                    name="organization"
                    value={profileForm.organization}
                    onChange={handleProfileInputChange}
                    placeholder="Company or team name"
                  />
                </label>
              </div>
              {renderIdentityFields("Confirm your current security answers to update account details.")}
              {profileError && <div className="profile-form__error">{profileError}</div>}
              <div className="profile-form__actions">
                <button
                  type="button"
                  className="mm-text-button"
                  onClick={() => {
                    setEditingProfile(false);
                    setProfileError(null);
                    setProfileForm(initialProfileForm);
                    setIdentityError(null);
                    setIdentityForm(initialIdentityForm);
                  }}
                  disabled={savingProfile}
                >
                  Cancel
                </button>
                <button type="submit" className="mm-primary-button" disabled={savingProfile}>
                  {savingProfile ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          ) : (
            <dl className="profile-details">
              <div>
                <dt>Full name</dt>
                <dd>{user.fullname || "Not provided"}</dd>
              </div>
              <div>
                <dt>Username</dt>
                <dd>{user.username}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>Organization</dt>
                <dd>{user.organization || "Not provided"}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{statusLabel(user.state)}</dd>
              </div>
              <div>
                <dt>Security questions</dt>
                <dd>{securityQuestions.length >= 2 ? `${securityQuestions.length} saved` : "Not configured"}</dd>
              </div>
            </dl>
          )}
        </SectionCard>

        <SectionCard
          title="Security Questions"
          extra={
            !editingSecurity ? (
              <button
                type="button"
                className="mm-text-button"
                onClick={() => {
                  setEditingSecurity(true);
                  setIdentityError(null);
                  setIdentityForm(initialIdentityForm);
                }}
              >
                Edit questions
              </button>
            ) : null
          }
        >
          {editingSecurity ? (
            <form className="profile-form" onSubmit={handleSecuritySubmit}>
              <div className="profile-form__grid">
                {securityForm.map((item, index) => (
                  <div key={index} className="profile-form__pair">
                    <label>
                      <span>Question {index + 1}</span>
                      <input
                        value={item.question}
                        onChange={(event) => handleSecurityFieldChange(index, "question", event.target.value)}
                        placeholder="Security question"
                      />
                    </label>
                    <label>
                      <span>Answer</span>
                      <input
                        type="password"
                        value={item.answer}
                        onChange={(event) => handleSecurityFieldChange(index, "answer", event.target.value)}
                        placeholder="Answer"
                      />
                    </label>
                  </div>
                ))}
              </div>
              {renderIdentityFields("Confirm your existing answers before saving new security questions.")}
              {securityError && <div className="profile-form__error">{securityError}</div>}
              <div className="profile-form__actions">
                <button
                  type="button"
                  className="mm-text-button"
                  onClick={() => {
                    setEditingSecurity(false);
                    setSecurityError(null);
                    setSecurityForm(initialSecurityForm);
                    setIdentityError(null);
                    setIdentityForm(initialIdentityForm);
                  }}
                  disabled={savingSecurity}
                >
                  Cancel
                </button>
                <button type="submit" className="mm-primary-button" disabled={savingSecurity}>
                  {savingSecurity ? "Saving..." : "Save"}
                </button>
              </div>
              <p className="profile-helper">We'll email you to confirm updates to your security questions.</p>
            </form>
          ) : securityQuestions.length === 0 ? (
            <div className="profile-empty">
              <div className="profile-empty__title">Security questions not set</div>
              <div className="profile-empty__subtitle">Add security questions to strengthen account recovery.</div>
            </div>
          ) : (
            <ul className="profile-security-list">
              {securityQuestions.map((question, index) => (
                <li key={question}>
                  <span className="profile-security-index">{index + 1}.</span>
                  <span>{question}</span>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Password Management"
        extra={
          <button
            type="button"
            className="mm-text-button"
            onClick={() =>
              setShowPasswordForm((prev) => {
                const next = !prev;
                setIdentityError(null);
                setIdentityForm(initialIdentityForm);
                return next;
              })
            }
          >
            {showPasswordForm ? "Hide form" : "Change password"}
          </button>
        }
      >
        {showPasswordForm ? (
          <div className="profile-password-panel">
            <form className="profile-form" onSubmit={handlePasswordSubmit}>
              <div className="profile-form__grid profile-form__grid--two">
                <label>
                  <span>Current password</span>
                  <input
                    type="password"
                    name="currentPassword"
                    value={passwordForm.currentPassword}
                    onChange={handlePasswordInputChange}
                    placeholder="Enter your current password"
                  />
                </label>
                <label>
                  <span>New password</span>
                  <input
                    type="password"
                    name="newPassword"
                    value={passwordForm.newPassword}
                    onChange={handlePasswordInputChange}
                    placeholder="Choose a new password"
                  />
                  {passwordStrength.status !== "idle" && (
                    <div
                      className={`profile-password-hint profile-password-hint--${
                        passwordStrength.status === "strong"
                          ? "good"
                          : passwordStrength.status === "weak"
                            ? "warn"
                            : "neutral"
                      }`}
                    >
                      {passwordStrength.message}
                    </div>
                  )}
                </label>
                <label>
                  <span>Confirm new password</span>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={passwordForm.confirmPassword}
                    onChange={handlePasswordInputChange}
                    placeholder="Repeat your new password"
                  />
                </label>
              </div>
              {renderIdentityFields("Confirm your security answers before changing your password.")}
              {passwordError && <div className="profile-form__error">{passwordError}</div>}
              <div className="profile-form__actions">
                <button type="submit" className="mm-primary-button" disabled={changingPassword}>
                  {changingPassword ? "Updating..." : "Update password"}
                </button>
              </div>

              <div className="profile-password-actions">
                <span>Forgot your password?</span>
                <button
                  type="button"
                  className="mm-text-button"
                  onClick={handlePasswordResetRequest}
                  disabled={sendingReset}
                >
                  {sendingReset ? "Sending email..." : "Send reset link"}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="profile-empty">
            <div className="profile-empty__title">Keep your account secure</div>
            <div className="profile-empty__subtitle">
              Use a strong, unique password and update it regularly to protect your meetings.
            </div>
            <button
              type="button"
              className="mm-text-button"
              onClick={handlePasswordResetRequest}
              disabled={sendingReset}
            >
              {sendingReset ? "Sending email..." : "Forgot password? Send reset link"}
            </button>
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Account Controls"
        extra={
          user.state === "pending" ? (
            <button
              type="button"
              className="mm-text-button"
              onClick={handleResendVerification}
              disabled={sendingVerification}
            >
              {sendingVerification ? "Sending..." : "Resend verification email"}
            </button>
          ) : null
        }
      >
        <div className="profile-actions">
          <div className="profile-action">
            <div className="profile-action__title">Sessions and sign out</div>
            <div className="profile-action__subtitle">
              Sign out to end your current session. This will also clear remembered login preferences.
            </div>
          </div>
          <button type="button" className="mm-primary-button" onClick={handleLogout} disabled={signingOut}>
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>

        <div className="profile-danger">
          <div className="profile-action">
            <div className="profile-action__title">Delete account</div>
            <div className="profile-action__subtitle">
              Permanently remove your profile and all meetings. This action cannot be undone.
            </div>
          </div>
          {!showDeleteConfirm ? (
            <button
              type="button"
              className="mm-danger-button"
              onClick={() => {
                setShowDeleteConfirm(true);
                setIdentityError(null);
                setIdentityForm(initialIdentityForm);
              }}
              disabled={deletingAccount}
            >
              Delete account
            </button>
          ) : (
            <div className="profile-delete-confirm">
              <p>Are you sure you want to delete your account? This will permanently remove all data associated with it.</p>
              {renderIdentityFields("Confirm your security answers to permanently delete your account.")}
              <div className="profile-delete-actions">
                <button
                  type="button"
                  className="mm-text-button"
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setIdentityError(null);
                    setIdentityForm(initialIdentityForm);
                  }}
                  disabled={deletingAccount}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="mm-danger-button"
                  onClick={handleDeleteAccount}
                  disabled={deletingAccount}
                >
                  {deletingAccount ? "Deleting..." : "Confirm delete"}
                </button>
              </div>
            </div>
          )}
        </div>
      </SectionCard>
    </section>
  );
}
