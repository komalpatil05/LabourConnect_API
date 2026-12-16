import { z } from 'zod';

const mobileNumberSchema = z
  .string()
  .trim()
  .min(1, 'Mobile number is required.')
  .refine(
    (val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    },
    { message: 'Enter a valid mobile number (10 to 15 digits).' }
  );

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name must be 120 characters or fewer.'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Enter a valid email address.'),
    mobileNumber: mobileNumberSchema,
    password: z
      .string()
      .min(6, 'Password must be at least 6 characters.')
      .max(128, 'Password must be 128 characters or fewer.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    role: z.enum(['labour', 'employer'], {
      error: 'Role must be either labour or employer.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().trim().min(1, 'Refresh token is required.'),
});

export const resendConfirmationSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.'),
});

export const updateProfileSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(120, 'Full name must be 120 characters or fewer.')
      .optional(),
    mobileNumber: mobileNumberSchema.optional(),
  })
  .strict()
  .refine((data) => data.fullName !== undefined || data.mobileNumber !== undefined, {
    message: 'Provide at least fullName or mobileNumber to update.',
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type ResendConfirmationInput = z.infer<typeof resendConfirmationSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
