import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { handleCors, jsonHeaders } from '../_shared/cors.ts';

/**
 * Health check endpoint.
 * Used to keep edge functions warm and verify deployment status.
 */
serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  return new Response(
    JSON.stringify({
      status: 'ok',
      timestamp: new Date().toISOString(),
    }),
    { status: 200, headers: jsonHeaders(req) },
  );
});
