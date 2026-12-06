// viper fleet public API (INT-01): the edge function on the VPS, next to traccar-auth.
// Deploy: copy this folder to /docker/viper-fleet/volumes/functions/public-api/ (deploy/functions.sh).
// The routing and checks are in core.js; this file only connects it to the database and Traccar.
//
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set by the Supabase functions container.
// Locations (locations.js) also need, as secrets of the functions container:
//   TRACCAR_URL        Traccar inside the docker network, e.g. http://traccar:8082 (the address
//                      traccar-auth uses)
//   TRACCAR_API_TOKEN  a token of a read-only Traccar user that sees the organizations' devices
//                      (Traccar: the user's page → "Token")
// Without them the location routes answer 503 not_configured and the rest works.
import { handle } from './core.js';

const url = Deno.env.get('SUPABASE_URL');
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
// Optional, not secret: the public address of the function for links in answers, e.g.
// https://viper-fleet-api.example.com/functions/v1/public-api. Without it the X-Forwarded-* headers
// are used.
const publicUrl = Deno.env.get('PUBLIC_API_URL') ?? null;
const traccarUrl = Deno.env.get('TRACCAR_URL') ?? '';
const traccarToken = Deno.env.get('TRACCAR_API_TOKEN') ?? '';

// Calls a database function through PostgREST with the service role.
const rpc = async (name: string, args: Record<string, unknown>) => {
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: serviceKey ?? '',
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!response.ok) {
    throw new Error(`${name}: ${response.status}`);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
};

// GET from Traccar's API with the read-only token; arrays become repeated parameters.
const traccar =
  traccarUrl && traccarToken
    ? async (path: string, params: Record<string, unknown>) => {
        const target = new URL(path, traccarUrl);
        for (const [key, value] of Object.entries(params)) {
          for (const item of Array.isArray(value) ? value : [value]) {
            if (item != null) target.searchParams.append(key, String(item));
          }
        }
        const response = await fetch(target, {
          headers: { Authorization: `Bearer ${traccarToken}`, Accept: 'application/json' },
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) {
          throw new Error(`traccar ${path}: ${response.status}`);
        }
        return response.json();
      }
    : null;

Deno.serve((request: Request) => handle(request, { rpc, traccar, publicUrl }));
