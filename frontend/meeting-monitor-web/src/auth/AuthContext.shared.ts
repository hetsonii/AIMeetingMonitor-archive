import { createContext, useContext } from "react";
import type {
  AuthUser,
  RegisterPayload,
  UpdateProfilePayload,
  UpdateSecurityQuestionsPayload,
  ChangePasswordPayload,
  DeleteAccountPayload,
} from "../services/auth.client";

export type LoginOptions = {
  remember?: boolean;
};

export type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  login(email: string, password: string, options?: LoginOptions): Promise<AuthUser>;
  register(payload: RegisterPayload): Promise<AuthUser>;
  logout(): Promise<void>;
  refresh(): Promise<AuthUser | null>;
  resendVerification(): Promise<void>;
  updateProfileDetails(payload: UpdateProfilePayload): Promise<AuthUser>;
  updateSecurityQuestions(payload: UpdateSecurityQuestionsPayload): Promise<void>;
  changePassword(payload: ChangePasswordPayload): Promise<void>;
  deleteAccount(payload: DeleteAccountPayload): Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}

export function useAuth() {
  return useAuthContext();
}
