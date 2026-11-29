import { createParseHandler } from '../_shared/parse-handler.js';
import { makeDeps } from '../_shared/supabase-deps.ts';
Deno.serve(createParseHandler(makeDeps()));
