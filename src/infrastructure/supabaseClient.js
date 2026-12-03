const SUPABASE_URL = "https://wyzyqoniikhghhtvapfm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_z5gLOnrnBElRWxZJXc5uqg_HcCSoKLV";

export function getSupabaseClient() {
  const createClient = globalThis.supabase?.createClient;
  if (!createClient) {
    throw new Error("O cliente Supabase não foi carregado. Verifique sua conexão e atualize a página.");
  }
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}
