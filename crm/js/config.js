/* Varco CRM — configurazione.
 *
 * Finche' i due valori qui sotto sono vuoti il CRM gira in MODALITA' DEMO:
 * dati di esempio salvati solo nel browser di chi lo apre, nessun server.
 *
 * Per usarlo davvero: crea il progetto Supabase, esegui supabase/schema.sql
 * e incolla qui URL e chiave "anon / publishable" (Project Settings -> API).
 * Quella chiave e' pubblica per costruzione: i dati li protegge la Row Level
 * Security definita nello schema. La chiave "service_role" invece NON va mai
 * scritta qui: sta solo nelle variabili d'ambiente di Vercel.
 * Istruzioni complete in crm/README.md.
 */
window.VARCO_CRM_CONFIG = {
  supabaseUrl: "https://knlnlewrfpuxeeclgmbm.supabase.co",
  supabaseAnonKey: "sb_publishable_uYbKQm2x_9HkQHwzoAQsDw_cjgRtbLF"
};
