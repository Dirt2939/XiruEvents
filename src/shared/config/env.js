const config = window.__XIRU_CONFIG__ ?? {};

export const env = {
  appName: config.APP_NAME || 'XiruEvents',
  appEnv: config.APP_ENV || 'development',
  supabaseUrl: config.SUPABASE_URL || '',
  supabaseAnonKey: config.SUPABASE_ANON_KEY || '',
  paymentsMode: config.PAYMENTS_MODE || 'simulation'
};

export function hasSupabaseConfig() {
  return Boolean(
    env.supabaseUrl.startsWith('https://') &&
      env.supabaseAnonKey.length > 30 &&
      !env.supabaseUrl.includes('seu-projeto') &&
      !env.supabaseAnonKey.includes('sua-chave')
  );
}
