import { useEffect, useState } from "react";
import type { ReactNode, ReactElement } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { CONFIG } from "../config";
import type {
  AuthUser,
  RegisterPayload,
  UpdateProfilePayload,
  UpdateSecurityQuestionsPayload,
  ChangePasswordPayload,
  DeleteAccountPayload,
} from "../services/auth.client";
import {
  ApiRequestError,
  fetchCurrentUser,
  loginAccount,
  logoutAccount,
  registerAccount,
  resendVerificationRequest,
  updateProfileDetailsRequest,
  updateSecurityQuestionsRequest,
  changePasswordRequest,
  deleteUserRequest,
} from "../services/auth.client";
import { pushToast } from "../components/toastBus";
import {
  AuthContext,
  type AuthContextValue,
  type LoginOptions,
  useAuthContext,
} from "./AuthContext.shared";

const REMEMBER_KEY = "mm:remember";
const SESSION_KEY = "mm:session";

const mockUser: AuthUser = {
  id: 1,
  username: "demo",
  fullname: "Demo User",
  email: "demo@meetingmonitor.dev",
  organization: "Meeting Monitor Labs",
  state: "active",
  securityQuestions: [],
  name: "Demo User",
};

type ProviderProps = {
  children: ReactNode;
};

export function AuthProvider({ children }: ProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const isMockMode = CONFIG.DATA_MODE === "mock";

  useEffect(() => {
    if (isMockMode) {
      setUser(mockUser);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const shouldHydrate =
      localStorage.getItem(REMEMBER_KEY) === "1" || sessionStorage.getItem(SESSION_KEY) === "1";

    if (!shouldHydrate) {
      setUser(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchCurrentUser()
      .then((info) => {
        if (!cancelled) setUser(info);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isMockMode]);

  async function login(email: string, password: string, options?: LoginOptions) {
    if (isMockMode) {
      setUser(mockUser);
      return mockUser;
    }

    await loginAccount(email, password);
    sessionStorage.setItem(SESSION_KEY, "1");
    if (options?.remember) {
      localStorage.setItem(REMEMBER_KEY, "1");
    } else {
      localStorage.removeItem(REMEMBER_KEY);
    }
    const info = await fetchCurrentUser();
    setUser(info);
    return info;
  }

  async function register(payload: RegisterPayload) {
    if (isMockMode) {
      setUser(mockUser);
      return mockUser;
    }

    await registerAccount(payload);
    sessionStorage.setItem(SESSION_KEY, "1");
    const info = await fetchCurrentUser();
    setUser(info);
    return info;
  }

  async function logout() {
    if (isMockMode) {
      setUser(null);
      return;
    }
    try {
      await logoutAccount();
    } catch {
      // ignore network errors during logout
    } finally {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(REMEMBER_KEY);
      setUser(null);
    }
  }

  async function refresh() {
    if (isMockMode) {
      setUser(mockUser);
      return mockUser;
    }
    try {
      const info = await fetchCurrentUser();
      setUser(info);
      return info;
    } catch {
      setUser(null);
      return null;
    }
  }

  async function resendVerification() {
    if (isMockMode) return;
    await resendVerificationRequest();
  }

  async function updateProfileDetailsValue(payload: UpdateProfilePayload) {
    if (isMockMode) {
      const base = user ?? mockUser;
      const nextUser: AuthUser = {
        ...base,
        fullname: payload.fullname,
        username: payload.username,
        email: payload.email,
        organization: payload.organization ?? "",
        name: payload.fullname || payload.username || base.name,
      };
      setUser(nextUser);
      return nextUser;
    }
    await updateProfileDetailsRequest(payload);
    const info = await refresh();
    if (!info) {
      throw new ApiRequestError("Failed to refresh profile.");
    }
    return info;
  }

  async function updateSecurityQuestionsValue(payload: UpdateSecurityQuestionsPayload) {
    if (isMockMode) {
      const base = user ?? mockUser;
      const nextUser: AuthUser = {
        ...base,
        securityQuestions: payload.secqs.map(({ question }) => question),
      };
      setUser(nextUser);
      return;
    }
    await updateSecurityQuestionsRequest(payload);
    await refresh();
  }

  async function changePasswordValue(payload: ChangePasswordPayload) {
    if (isMockMode) return;
    await changePasswordRequest(payload);
  }

  async function deleteAccountValue(payload: DeleteAccountPayload) {
    if (isMockMode) {
      setUser(null);
      return;
    }
    await deleteUserRequest(payload);
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(REMEMBER_KEY);
    setUser(null);
  }

  const value: AuthContextValue = {
    user,
    loading,
    login,
    register,
    logout,
    refresh,
    resendVerification,
    updateProfileDetails: updateProfileDetailsValue,
    updateSecurityQuestions: updateSecurityQuestionsValue,
    changePassword: changePasswordValue,
    deleteAccount: deleteAccountValue,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

type RequireAuthProps = {
  children: ReactElement;
};

function PendingVerificationNotice() {
  const { resendVerification } = useAuthContext();
  const [sending, setSending] = useState(false);

  async function handleResend() {
    try {
      setSending(true);
      await resendVerification();
      pushToast({ id: "resend-ok", text: "Verification email sent." });
    } catch (error) {
      const message =
        error instanceof ApiRequestError && error.code
          ? error.message
          : "Failed to send verification email.";
      pushToast({ id: "resend-fail", text: message, level: "error" });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="card" style={{ maxWidth: 480, margin: "3rem auto", textAlign: "center" }}>
      <h3>Email verification required</h3>
      <p className="muted" style={{ marginTop: 12 }}>
        Please check your inbox and click the verification link to activate your account.
      </p>
      <button onClick={handleResend} disabled={sending} style={{ marginTop: 16 }}>
        {sending ? "Sending..." : "Resend verification email"}
      </button>
    </div>
  );
}

export function RequireAuth({ children }: RequireAuthProps) {
  const { user, loading } = useAuthContext();
  const location = useLocation();

  if (loading) return <div className="card">Checking session...</div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (user.state === "pending") return <PendingVerificationNotice />;
  return children;
}



