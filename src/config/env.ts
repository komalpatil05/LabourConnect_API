import 'dotenv/config';

type NodeEnvironment = 'development' | 'production' | 'test';

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function requireFirstEnv(names: [string, ...string[]]): string {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) {
      return value;
    }
  }
  throw new Error(
    `Missing required environment variable: ${names.join(' (or ') + ')'.repeat(names.length - 1)}`
  );
}

function parseSupabaseUrl(raw: string): string {
  const trimmed = raw.replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Invalid SUPABASE_URL: "${raw}" is not a valid URL.`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Invalid SUPABASE_URL protocol: ${parsed.protocol}`);
  }
  return trimmed;
}

function parseNodeEnv(raw: string | undefined): NodeEnvironment {
  const normalized = (raw?.trim() || 'development').toLowerCase();
  if (normalized === 'production' || normalized === 'test' || normalized === 'development') {
    return normalized;
  }
  throw new Error(
    `Invalid NODE_ENV value: "${raw}". Expected development, production, or test.`
  );
}

const portRaw = process.env.PORT?.trim() || '4000';
const port = Number(portRaw);
if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  throw new Error(`Invalid PORT value: ${portRaw}`);
}

export const env = {
  nodeEnv: parseNodeEnv(process.env.NODE_ENV),
  port,
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  supabaseUrl: parseSupabaseUrl(requireEnv('SUPABASE_URL')),
  supabaseAnonKey: requireFirstEnv(['SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY']),
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null,
};
