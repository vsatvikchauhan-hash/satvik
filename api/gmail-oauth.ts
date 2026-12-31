import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

const html = (title: string, content: string) => new Response(
  `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font:16px system-ui;max-width:760px;margin:48px auto;padding:0 20px;color:#242323"><h1>${title}</h1>${content}</body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'", 'X-Content-Type-Options': 'nosniff' } },
)

const config = () => ({
  clientId: process.env.GMAIL_CLIENT_ID,
  clientSecret: process.env.GMAIL_CLIENT_SECRET,
  redirectUri: process.env.GMAIL_REDIRECT_URI,
  stateSecret: process.env.GMAIL_OAUTH_STATE_SECRET,
})

const cookieName = 'kalak_gmail_oauth_state'
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const signature = (state: string, secret: string) => createHmac('sha256', secret).update(state).digest('hex')

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const action = url.searchParams.get('action') ?? (url.searchParams.has('code') ? 'callback' : '')
  const { clientId, clientSecret, redirectUri, stateSecret } = config()
  if (!clientId || !clientSecret || !redirectUri || !stateSecret) {
    return html('Gmail authorization is not configured', '<p>Ask the site administrator to add the Gmail OAuth client ID, client secret, redirect URI and state secret to Vercel environment variables, then redeploy.</p>')
  }

  if (action === 'start') {
    const state = randomBytes(32).toString('hex')
    const signed = `${state}.${signature(state, stateSecret)}`
    const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    auth.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/gmail.send',
      access_type: 'offline',
      prompt: 'consent select_account',
      include_granted_scopes: 'true',
      state,
    }).toString()
    return new Response(null, {
      status: 302,
      headers: {
        Location: auth.toString(),
        'Set-Cookie': `${cookieName}=${signed}; HttpOnly; Secure; SameSite=Lax; Path=/api/gmail-oauth; Max-Age=600`,
        'Cache-Control': 'no-store',
      },
    })
  }

  if (action !== 'callback') return html('Gmail authorization', '<p>To begin authorization, open <code>/api/gmail-oauth?action=start</code>.</p>')

  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state') ?? ''
  const cookie = request.headers.get('cookie') ?? ''
  const cookieValue = cookie.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1) ?? ''
  const [cookieState, cookieSignature] = cookieValue.split('.')
  const expected = cookieState ? signature(cookieState, stateSecret) : ''
  const actualBytes = Buffer.from(cookieSignature ?? '')
  const expectedBytes = Buffer.from(expected)
  if (!code || !state || state !== cookieState || actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) {
    return html('Authorization could not be verified', '<p>The security check failed or the authorization link expired. Start again from the Vercel deployment after checking its configuration.</p>')
  }

  const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: 'authorization_code' }),
    signal: AbortSignal.timeout(10000),
  })
  if (!tokenResponse.ok) {
    return html('Google authorization failed', '<p>Google did not complete authorization. Check the OAuth client and exact redirect URI, then try again.</p>')
  }
  const tokens = (await tokenResponse.json()) as { refresh_token?: string }
  if (!tokens.refresh_token) {
    return html('No refresh token returned', '<p>Google did not return a refresh token. The account owner should remove the existing Kalaakruti authorization from their Google Account connections, then start the consent flow again.</p>')
  }

  // Display once for manual entry in Vercel. Never log or persist this credential here.
  return html('Gmail authorization successful',
    `<p>Copy this refresh token directly into the Vercel environment variable <code>GMAIL_REFRESH_TOKEN</code>. Treat it like a password. Do not send it to anyone or paste it into chat.</p><textarea readonly rows="5" style="width:100%;box-sizing:border-box;padding:12px">${escapeHtml(tokens.refresh_token)}</textarea><p>After adding it to Vercel, redeploy the project. Then close this page.</p>`)
}
