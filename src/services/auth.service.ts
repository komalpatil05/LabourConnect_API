import type { SupabaseClient, User } from '@supabase/supabase-js';
import { env } from '../config/env.js';
import { createAuthClient, createUserClient } from '../config/supabase.js';
import { ApiError } from '../middleware/error.middleware.js';
import type {
  AuthSessionPayload,
  UserProfile,
  UserRole,
} from '../models/auth.model.js';
import type {
  LoginInput,
  RegisterInput,
  UpdateProfileInput,
} from '../validators/auth.validator.js';

export function getDashboardRouteForRole(role: UserRole): 'find-jobs' | 'employer-dashboard' {
  return role === 'employer' ? 'employer-dashboard' : 'find-jobs';
}

function mapSupabaseAuthError(message: string): {
  statusCode: number;
  code: string;
  message: string;
} {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return {
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email address or password. Please check your credentials and try again.',
    };
  }
  if (lower.includes('email not confirmed')) {
    return {
      statusCode: 403,
      code: 'EMAIL_NOT_CONFIRMED',
      message:
        'Please confirm your email address before signing in. Check your inbox or resend the confirmation email.',
    };
  }
  if (
    lower.includes('already registered') ||
    lower.includes('already exists') ||
    lower.includes('user_already_exists')
  ) {
    return {
      statusCode: 409,
      code: 'EMAIL_ALREADY_REGISTERED',
      message: 'An account with this email address is already registered. Please sign in instead.',
    };
  }
  if (lower.includes('email rate limit') || lower.includes('over_email_send_rate_limit')) {
    return {
      statusCode: 429,
      code: 'EMAIL_RATE_LIMIT',
      message:
        'Email confirmation rate limit reached on Supabase. Please wait before trying again, or configure custom SMTP / disable email confirmation in Supabase Auth settings.',
    };
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return {
      statusCode: 429,
      code: 'RATE_LIMITED',
      message: 'Too many attempts. Please wait a moment and try again.',
    };
  }
  return {
    statusCode: 400,
    code: 'AUTH_ERROR',
    message,
  };
}

export async function getOrEnsureProfile(
  userClient: SupabaseClient,
  user: User
): Promise<UserProfile> {
  const { data: existing, error: selectError } = await userClient
    .from('profiles')
    .select('id, full_name, email, mobile_number, role, created_at')
    .eq('id', user.id)
    .maybeSingle();

  if (existing) {
    return existing as UserProfile;
  }

  if (selectError) {
    throw new ApiError(500, selectError.message, 'PROFILE_FETCH_FAILED');
  }

  const meta = user.user_metadata ?? {};
  const rawRole = typeof meta.role === 'string' ? meta.role.trim().toLowerCase() : 'labour';
  const safeRole: UserRole = rawRole === 'employer' ? 'employer' : 'labour';
  const fullName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    user.email?.split('@')[0] ||
    'User';
  const mobileNumber = typeof meta.mobile_number === 'string' ? meta.mobile_number.trim() : '';

  const { data: inserted, error: insertError } = await userClient
    .from('profiles')
    .insert({
      id: user.id,
      full_name: fullName,
      email: (user.email ?? '').toLowerCase(),
      mobile_number: mobileNumber,
      role: safeRole,
    })
    .select('id, full_name, email, mobile_number, role, created_at')
    .single();

  if (insertError || !inserted) {
    throw new ApiError(
      500,
      insertError?.message || 'Unable to create user profile.',
      'PROFILE_CREATE_FAILED'
    );
  }

  return inserted as UserProfile;
}

export async function registerUser(input: RegisterInput): Promise<{
  needsEmailConfirmation: boolean;
  email: string;
  user: { id: string; email: string | undefined };
  profile?: UserProfile;
  session?: AuthSessionPayload;
  dashboardRoute?: 'find-jobs' | 'employer-dashboard';
}> {
  const authClient = createAuthClient();

  const { data: alreadyExists, error: rpcError } = await authClient.rpc(
    'is_email_registered',
    { check_email: input.email }
  );

  if (!rpcError && alreadyExists === true) {
    throw new ApiError(
      409,
      'An account with this email address is already registered. Please sign in instead.',
      'EMAIL_ALREADY_REGISTERED'
    );
  }

  const { data, error } = await authClient.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: {
        full_name: input.fullName,
        mobile_number: input.mobileNumber,
        role: input.role,
      },
    },
  });

  if (error) {
    const mapped = mapSupabaseAuthError(error.message);
    throw new ApiError(mapped.statusCode, mapped.message, mapped.code);
  }

  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw new ApiError(
      409,
      'An account with this email address is already registered. Please sign in instead.',
      'EMAIL_ALREADY_REGISTERED'
    );
  }

  if (!data.user) {
    throw new ApiError(500, 'Registration did not return a user record.', 'SIGNUP_FAILED');
  }

  if (data.session) {
    const userClient = createUserClient(data.session.access_token);
    const profile = await getOrEnsureProfile(userClient, data.user);
    return {
      needsEmailConfirmation: false,
      email: input.email,
      user: { id: data.user.id, email: data.user.email },
      profile,
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at ?? null,
      },
      dashboardRoute: getDashboardRouteForRole(profile.role),
    };
  }

  return {
    needsEmailConfirmation: true,
    email: input.email,
    user: { id: data.user.id, email: data.user.email },
  };
}

export async function loginUser(input: LoginInput): Promise<{
  user: { id: string; email: string | undefined };
  profile: UserProfile;
  session: AuthSessionPayload;
  dashboardRoute: 'find-jobs' | 'employer-dashboard';
}> {
  const authClient = createAuthClient();
  const { data, error } = await authClient.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });

  if (error) {
    const mapped = mapSupabaseAuthError(error.message);
    throw new ApiError(mapped.statusCode, mapped.message, mapped.code);
  }

  if (!data.user || !data.session) {
    throw new ApiError(401, 'Unable to establish an authenticated session.', 'LOGIN_FAILED');
  }

  const userClient = createUserClient(data.session.access_token);
  const profile = await getOrEnsureProfile(userClient, data.user);

  return {
    user: { id: data.user.id, email: data.user.email },
    profile,
    session: {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at ?? null,
    },
    dashboardRoute: getDashboardRouteForRole(profile.role),
  };
}

export async function refreshUserSession(refreshToken: string): Promise<{
  user: { id: string; email: string | undefined };
  profile: UserProfile;
  session: AuthSessionPayload;
  dashboardRoute: 'find-jobs' | 'employer-dashboard';
}> {
  const authClient = createAuthClient();
  const { data, error } = await authClient.auth.refreshSession({
    refresh_token: refreshToken,
  });

  if (error || !data.session || !data.user) {
    throw new ApiError(
      401,
      'Your session has expired. Please sign in again.',
      'SESSION_EXPIRED'
    );
  }

  const userClient = createUserClient(data.session.access_token);
  const profile = await getOrEnsureProfile(userClient, data.user);

  return {
    user: { id: data.user.id, email: data.user.email },
    profile,
    session: {
      accessToken: data.session.access_token,
      refreshToken: data.session.refresh_token,
      expiresAt: data.session.expires_at ?? null,
    },
    dashboardRoute: getDashboardRouteForRole(profile.role),
  };
}

export async function logoutUser(accessToken: string | null): Promise<void> {
  if (!accessToken) return;
  const response = await fetch(`${env.supabaseUrl}/auth/v1/logout`, {
    method: 'POST',
    headers: {
      apikey: env.supabasePublishableKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok && response.status !== 401 && response.status !== 403) {
    let msg = 'Logout failed.';
    try {
      const errBody = (await response.json()) as { msg?: string; message?: string };
      msg = errBody.msg || errBody.message || msg;
    } catch {
      // Ignore JSON parse errors
    }
    throw new ApiError(response.status, msg, 'LOGOUT_FAILED');
  }
}

export async function resendConfirmation(email: string): Promise<void> {
  const authClient = createAuthClient();
  const { error } = await authClient.auth.resend({
    type: 'signup',
    email,
  });
  if (error) {
    const mapped = mapSupabaseAuthError(error.message);
    throw new ApiError(mapped.statusCode, mapped.message, mapped.code);
  }
}

export async function updateOwnProfile(
  accessToken: string,
  userId: string,
  input: UpdateProfileInput
): Promise<UserProfile> {
  const userClient = createUserClient(accessToken);
  const patch: { full_name?: string; mobile_number?: string } = {};
  if (input.fullName !== undefined) patch.full_name = input.fullName;
  if (input.mobileNumber !== undefined) patch.mobile_number = input.mobileNumber;

  const { data, error } = await userClient
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select('id, full_name, email, mobile_number, role, created_at')
    .single();

  if (error || !data) {
    throw new ApiError(
      400,
      error?.message || 'Could not update user profile.',
      'PROFILE_UPDATE_FAILED'
    );
  }

  return data as UserProfile;
}
