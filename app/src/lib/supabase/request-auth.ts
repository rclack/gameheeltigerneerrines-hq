import "server-only";

import { createClient as createSupabaseClient, type SupabaseClient, type User } from "@supabase/supabase-js";

import { createClient as createCookieClient } from "@/lib/supabase/server";
import { authenticateRequestIdentity } from "@/lib/supabase/request-auth-core";
import type { Database } from "@/types/database";

export interface AuthenticatedRequestContext {
  supabase: SupabaseClient<Database>;
  user: User;
  method: "bearer" | "cookie";
}

type RequestAuthDependencies = {
  createCookieClient: typeof createCookieClient;
  createBearerClient: (token: string) => SupabaseClient<Database>;
};

function createBearerClient(token: string) {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    },
  );
}

const DEFAULT_DEPENDENCIES: RequestAuthDependencies = { createCookieClient, createBearerClient };

export async function authenticateRequest(
  request: Request,
  dependencies: RequestAuthDependencies = DEFAULT_DEPENDENCIES,
): Promise<AuthenticatedRequestContext | null> {
  const result = await authenticateRequestIdentity(request, {
    createCookieClient: dependencies.createCookieClient,
    createBearerClient: dependencies.createBearerClient,
    getCookieUser: async (client) => {
      const { data: { user }, error } = await client.auth.getUser();
      return { user, error };
    },
    getBearerUser: async (client, token) => {
      const { data: { user }, error } = await client.auth.getUser(token);
      return { user, error };
    },
  });
  return result ? { supabase: result.client, user: result.user, method: result.method } : null;
}
