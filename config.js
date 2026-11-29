// Settings for Caden's Cards.
// Leave supabaseUrl and supabaseKey empty to stay in TEST MODE (orders saved in this browser only).
// To go live, paste the two values from Supabase > Project Settings > API:
//   supabaseUrl = "Project URL", supabaseKey = the "anon" / "publishable" key (it is meant to be public).
// NEVER paste the "service_role" / "secret" key here.
window.CC_CONFIG = {
  supabaseUrl: '',
  supabaseKey: '',
  // Test-mode admin passcode. Not real security; ignored once the database is connected.
  testPasscode: 'caden-test'
};
