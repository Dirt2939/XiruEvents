const publicConfigKeys = ['APP_NAME', 'APP_ENV', 'SUPABASE_URL', 'SUPABASE_ANON_KEY', 'PAYMENTS_MODE'];

export default function handler(_request, response) {
  const config = publicConfigKeys.reduce((result, key) => {
    result[key] = process.env[key] ?? '';
    return result;
  }, {});

  response.setHeader('Content-Type', 'text/javascript; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.status(200).send(`window.__XIRU_CONFIG__ = ${JSON.stringify(config)};`);
}
