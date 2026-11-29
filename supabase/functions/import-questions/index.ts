import { createImportHandler } from '../_shared/import-handler.js';
import { makeDeps } from '../_shared/supabase-deps.ts';
Deno.serve(createImportHandler(makeDeps()));
