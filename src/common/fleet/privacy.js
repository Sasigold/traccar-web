// Employee location privacy (ISR-03). The rules live next to the public API, which applies them
// on the server too (locations through the API, INT-01); the app and the edge function import the
// same file, as with resources.js.
export * from '../../../supabase/functions/public-api/privacy.js';
