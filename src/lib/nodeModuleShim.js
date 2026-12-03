// Supabase's browser build imports createRequire only for Node OS metadata.
// Vite's browser bundle never needs that Node-only path; keep the import safe.
export function createRequire() {
  return () => {
    throw new Error('Node built-in modules are not available in the browser.');
  };
}
