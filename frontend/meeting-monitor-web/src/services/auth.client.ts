import { runtimeConfig } from "../utils/runtimeConfig";

export type ApiErrorCode =
  | "INVALID_INPUT"
  | "INVALID_SECURITY_QUESTIONS"
  | "EMAIL_EXISTS"
  | "SERVER_ERROR"
  | "INVALID_CREDENTIALS"
  | "UNAUTHORIZED"
  | "INVALID_EMAIL"
  | "INVALID_SECURITY_ANSWERS"
  | "ALREADY_ACTIVE"
  | "TRY_AGAIN_LATER"
  | "INVALID_TOKEN"
  | "USER_DELETED"
  | "PENDING"
  | "SQL_ERROR"
  | "WEAK_PASSWORD";

const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  INVALID_INPUT: "Invalid request. Please check the fields and try again.",
  INVALID_SECURITY_QUESTIONS: "Security questions are invalid.",
  EMAIL_EXISTS: "An account with this email already exists.",
  SERVER_ERROR: "The server encountered an error. Please try again later.",
  INVALID_CREDENTIALS: "Invalid email or password.",
  UNAUTHORIZED: "Please sign in again to continue.",
  INVALID_EMAIL: "Please enter a valid email address.",
  INVALID_SECURITY_ANSWERS: "Security answers are incorrect.",
  ALREADY_ACTIVE: "This account is already active.",
  TRY_AGAIN_LATER: "Please try again later.",
  INVALID_TOKEN: "The requested token is invalid or expired.",
  USER_DELETED: "This account is no longer available.",
  PENDING: "Your account is pending verification.",
  SQL_ERROR: "A database error occurred. Please try again.",
  WEAK_PASSWORD: "Password does not meet security requirements.",
};

export class ApiRequestError extends Error {
  code?: ApiErrorCode;
  status?: number;
  details?: unknown;

  constructor(message: string, opts: { code?: ApiErrorCode; status?: number; details?: unknown } = {}) {
    super(message);
    this.name = "ApiRequestError";
    this.code = opts.code;
    this.status = opts.status;
    this.details = opts.details;
  }
}

function joinUrl(base: string, path: string) {
  if (!base) return path;
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

function mapError(code?: ApiErrorCode, fallback?: string) {
  if (!code) return fallback ?? "Request failed.";
  return ERROR_MESSAGES[code] ?? fallback ?? "Request failed.";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isArrayBufferView(value: unknown): value is ArrayBufferView {
  return typeof ArrayBuffer !== "undefined" && ArrayBuffer.isView(value as ArrayBufferView);
}

type RequestOptions = {
  allowSuccessFalse?: boolean;
};
type JsonBody = BodyInit | Record<string, unknown> | Array<unknown> | undefined;
type JsonRequestInit = Omit<RequestInit, "body"> & { body?: JsonBody };

async function requestJson<T>(path: string, init: JsonRequestInit = {}, options: RequestOptions = {}): Promise<T> {
  const { allowSuccessFalse = false } = options;
  const { API_BASE } = runtimeConfig();
  const url = joinUrl(API_BASE ?? "", path);
  const { body: rawBody, headers: initHeaders, ...rest } = init;
  const headers = new Headers(initHeaders ?? {});

  let finalBody: BodyInit | undefined;

  if (rawBody === undefined || rawBody === null) {
    finalBody = undefined;
  } else if (typeof FormData !== "undefined" && rawBody instanceof FormData) {
    finalBody = rawBody;
  } else if (
    rawBody instanceof Blob ||
    rawBody instanceof URLSearchParams ||
    rawBody instanceof ArrayBuffer ||
    isArrayBufferView(rawBody)
  ) {
    finalBody = rawBody as BodyInit;
  } else if (typeof rawBody === "string") {
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    finalBody = rawBody;
  } else {
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    finalBody = JSON.stringify(rawBody);
  }

  const response = await fetch(url, {
    ...rest,
    headers,
    credentials: "include",
    body: finalBody,
  });

  let data: unknown = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json().catch(() => null);
  }

  const jsonBody = isRecord(data) ? data : undefined;

  if (!response.ok) {
    const code = typeof jsonBody?.error === "string" ? (jsonBody.error as ApiErrorCode) : undefined;
    const message =
      typeof jsonBody?.message === "string"
        ? jsonBody.message
        : mapError(code, `Request failed (${response.status}).`);
    throw new ApiRequestError(message, { code, status: response.status, details: data });
  }

  if (!allowSuccessFalse && jsonBody && "success" in jsonBody && jsonBody.success !== true) {
    const code = typeof jsonBody.error === "string" ? (jsonBody.error as ApiErrorCode) : undefined;
    const message =
      typeof jsonBody.message === "string"
        ? jsonBody.message
        : mapError(code, "Request failed.");
    throw new ApiRequestError(message, { code, status: response.status, details: data });
  }

  return (data ?? {}) as T;
}

export type SecurityAnswerPayload = {
  question: string;
  answer: string;
};

export type RegisterPayload = {
  fullname: string;
  username: string;
  email: string;
  password: string;
  secqs: SecurityAnswerPayload[];
};

export type UpdateProfilePayload = {
  fullname: string;
  username: string;
  email: string;
  organization?: string;
  secqsAnswers: SecurityAnswerPayload[];
};

export type UpdateSecurityQuestionsPayload = {
  secqs: SecurityAnswerPayload[];
  secqsAnswers: SecurityAnswerPayload[];
};

export type ChangePasswordPayload = {
  currentPassword: string;
  newPassword: string;
  secqsAnswers: SecurityAnswerPayload[];
};

export type DeleteAccountPayload = {
  secqsAnswers: SecurityAnswerPayload[];
};

export type AuthUser = {
  id: number;
  username: string;
  fullname: string;
  email: string;
  organization?: string | null;
  state: "active" | "pending";
  securityQuestions: string[];
  name: string;
};

function mapUser(data: {
  id: number;
  username: string;
  fullname: string;
  email: string;
  organization?: string | null;
  state: "active" | "pending";
  security_questions: string[];
}): AuthUser {
  return {
    id: Number(data.id),
    username: data.username,
    fullname: data.fullname,
    email: data.email,
    organization: data.organization ?? "",
    state: data.state,
    securityQuestions: data.security_questions ?? [],
    name: data.fullname,
  };
}

export async function registerAccount(payload: RegisterPayload) {
  return requestJson<{ success: true; id: number; state: "active" | "pending" }>("/api/create_user", {
    method: "PUT",
    body: payload,
  });
}

export async function loginAccount(email: string, password: string) {
  return requestJson<{ success: true; id: number; state: "active" | "pending" }>("/api/login_user", {
    method: "POST",
    body: { email, password },
  });
}

export async function logoutAccount() {
  await requestJson<{ success: true }>("/api/logout_user", {
    method: "POST",
  });
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const data = await requestJson<{
    success: true;
    id: number;
    username: string;
    fullname: string;
    email: string;
    organization?: string | null;
    state: "active" | "pending";
    security_questions: string[];
  }>("/api/user_info");
  return mapUser(data);
}

export async function resendVerificationRequest() {
  await requestJson<{ success: true }>("/api/resend_verification_email");
}

export async function checkPasswordStrength(password: string) {
  return requestJson<{ success: boolean; error?: ApiErrorCode }>(
    "/api/check_password",
    {
      method: "POST",
      body: { password },
    },
    { allowSuccessFalse: true },
  );
}

export async function requestPasswordReset(email: string) {
  return requestJson<{ success: true; token?: string }>("/api/generate_reset", {
    method: "POST",
    body: { email },
  });
}

export async function resetPasswordWithToken(token: string, password: string) {
  return requestJson<{ success: true }>(`/api/reset_password/${encodeURIComponent(token)}`, {
    method: "POST",
    body: { password },
  });
}

export async function verifyAccountToken(token: string) {
  return requestJson<{ success: true; id: number }>(`/api/verify_user/${encodeURIComponent(token)}`);
}

export async function updateProfileDetailsRequest(payload: UpdateProfilePayload) {
  return requestJson<{ success: true }>("/api/update_user", {
    method: "POST",
    body: {
      fullname: payload.fullname,
      username: payload.username,
      email: payload.email,
      organization: payload.organization ?? "",
      secqs_answers: payload.secqsAnswers.map(({ question, answer }) => ({
        question,
        answer,
      })),
    },
  });
}

export async function updateSecurityQuestionsRequest(payload: UpdateSecurityQuestionsPayload) {
  return requestJson<{ success: true }>("/api/update_user", {
    method: "POST",
    body: {
      secqs: payload.secqs.map(({ question, answer }) => ({
        question,
        answer,
      })),
      secqs_answers: payload.secqsAnswers.map(({ question, answer }) => ({
        question,
        answer,
      })),
    },
  });
}

export async function changePasswordRequest(payload: ChangePasswordPayload) {
  return requestJson<{ success: true }>("/api/update_user", {
    method: "POST",
    body: {
      password: payload.newPassword,
      secqs_answers: payload.secqsAnswers.map(({ question, answer }) => ({
        question,
        answer,
      })),
    },
  });
}

export async function deleteUserRequest(payload: DeleteAccountPayload) {
  return requestJson<{ success: true }>("/api/delete_user", {
    method: "DELETE",
    body: {
      secqs_answers: payload.secqsAnswers.map(({ question, answer }) => ({
        question,
        answer,
      })),
    },
  });
}

export async function getSecurityQuestionsRequest() {
  return requestJson<{ success: true; secqs: string[] }>("/api/get_security_questions");
}





