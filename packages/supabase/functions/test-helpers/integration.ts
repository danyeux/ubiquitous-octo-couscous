import fs from 'node:fs';
import path from 'node:path';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type TestContext = {
  service: SupabaseClient;
  anon: SupabaseClient;
  prefix: string;
  createdUserIds: string[];
};

type TestUser = {
  id: string;
  email: string;
  password: string;
};

function readEnvFile(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) return {};

  const content = fs.readFileSync(filePath, 'utf8');
  const env: Record<string, string> = {};

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    const separatorIndex = trimmed.indexOf('=');
    if (separatorIndex === -1) continue;

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();
    env[key] = value;
  }

  return env;
}

function findRepoFile(relativePath: string): string | null {
  const candidates = [
    process.cwd(),
    path.resolve(process.cwd(), '..'),
    path.resolve(process.cwd(), '..', '..'),
    path.resolve(process.cwd(), '..', '..', '..'),
  ];

  for (const base of candidates) {
    const candidate = path.join(base, relativePath);
    if (fs.existsSync(candidate)) return candidate;
  }

  return null;
}

function firstNonEmpty(...values: Array<string | undefined>): string | undefined {
  return values.find((value) => typeof value === 'string' && value.length > 0);
}

function loadTestEnv() {
  const rootEnv = readEnvFile(findRepoFile('.env') ?? '');
  const webEnv = readEnvFile(findRepoFile(path.join('apps', 'web', '.env.local')) ?? '');

  const supabaseUrl = firstNonEmpty(
    process.env.SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    rootEnv.SUPABASE_URL,
    webEnv.NEXT_PUBLIC_SUPABASE_URL,
  );
  const anonKey = firstNonEmpty(
    process.env.SUPABASE_ANON_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    rootEnv.SUPABASE_ANON_KEY,
    webEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
  const serviceRoleKey = firstNonEmpty(
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    rootEnv.SUPABASE_SERVICE_ROLE_KEY,
    webEnv.SUPABASE_SERVICE_ROLE_KEY,
  );

  return { supabaseUrl, anonKey, serviceRoleKey };
}

export function hasIntegrationEnv(): boolean {
  const { supabaseUrl, anonKey, serviceRoleKey } = loadTestEnv();
  return Boolean(supabaseUrl && anonKey && serviceRoleKey);
}

export function createIntegrationContext(scope: string): TestContext {
  const { supabaseUrl, anonKey, serviceRoleKey } = loadTestEnv();

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    throw new Error('Missing Supabase integration test environment variables');
  }

  const service = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const anon = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const prefix = `it_${scope}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  return { service, anon, prefix, createdUserIds: [] };
}

export async function createUser(ctx: TestContext, label: string): Promise<TestUser> {
  const email = `${ctx.prefix}_${label}@example.com`;
  const password = `Pass_${ctx.prefix}_${label}!123`;

  const { data, error } = await ctx.service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `${label} ${ctx.prefix}` },
  });

  if (error || !data.user) {
    throw error ?? new Error('Failed to create test user');
  }

  ctx.createdUserIds.push(data.user.id);

  return { id: data.user.id, email, password };
}

export async function signInUser(ctx: TestContext, user: TestUser): Promise<SupabaseClient> {
  const { supabaseUrl, anonKey } = loadTestEnv();
  if (!supabaseUrl || !anonKey) throw new Error('Missing Supabase auth test environment variables');

  const client = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await client.auth.signInWithPassword({
    email: user.email,
    password: user.password,
  });

  if (error) throw error;

  return client;
}

export async function createBusinessAndProgram(
  ctx: TestContext,
  ownerId: string,
  overrides?: { stampTarget?: number; reward?: string },
  businessOverrides?: { timezone?: string },
) {
  const slug = `${ctx.prefix}-${Math.random().toString(36).slice(2, 8)}`;
  const reward = overrides?.reward ?? 'Free coffee';
  const stampTarget = overrides?.stampTarget ?? 10;

  const { data: business, error: businessError } = await ctx.service
    .from('businesses')
    .insert({
      owner_id: ownerId,
      name: `${ctx.prefix} Business`,
      slug,
      timezone: businessOverrides?.timezone ?? 'UTC',
    })
    .select('id')
    .single();

  if (businessError || !business) {
    throw businessError ?? new Error('Failed to create business');
  }

  const { data: program, error: programError } = await ctx.service
    .from('loyalty_programs')
    .insert({
      business_id: business.id,
      reward,
      program_type: 'stamps',
      collection_methods: ['qr', 'nfc'],
      stamp_target: stampTarget,
      is_active: true,
    })
    .select('id, stamp_target, reward')
    .single();

  if (programError || !program) {
    throw programError ?? new Error('Failed to create loyalty program');
  }

  return { businessId: business.id, programId: program.id, stampTarget: program.stamp_target, reward: program.reward };
}

export async function cleanupIntegrationContext(ctx: TestContext) {
  await ctx.service.from('businesses').delete().ilike('slug', `${ctx.prefix}%`);
  await ctx.service.from('account_devices').delete().ilike('device_id', `${ctx.prefix}%`);
  await ctx.service.from('business_modifier_claims').delete().ilike('device_id', `${ctx.prefix}%`);

  for (const userId of ctx.createdUserIds) {
    await ctx.service.from('profiles').delete().eq('id', userId);
    await ctx.service.auth.admin.deleteUser(userId);
  }
}
