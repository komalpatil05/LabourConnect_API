import 'dotenv/config';

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const portRaw = process.env.PORT?.trim() || '4000';
const port = Number(portRaw);
if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT value: ${portRaw}`);
}

export const env = {
  port,
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  supabaseUrl: requireEnv('SUPABASE_URL'),
  supabasePublishableKey: requireEnv('SUPABASE_PUBLISHABLE_KEY'),
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null,
};
