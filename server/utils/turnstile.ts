const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

/** Cloudflare's always-pass secret, paired with the dev site key in nuxt.config.ts */
const DEV_SECRET = '1x0000000000000000000000000000000AA'

/**
 * True when the token is valid, was minted on one of our own hostnames and, if the widget was rendered with an
 * action, it is `action`, so a token minted for another form or site cannot be replayed here. The always-pass
 * test secret returns no action and a placeholder hostname, so both checks are relaxed in dev only.
 */
export async function verifyTurnstile(token: string, secretKey: string, ip?: string, action?: string): Promise<boolean> {
  if (!token || token.length > 2048 || !secretKey) return false
  const hostnames = turnstileHostnames()
  if (!hostnames.size && !import.meta.dev) return false
  try {
    const body = new URLSearchParams({ secret: secretKey, response: token })
    if (ip) body.set('remoteip', ip)
    const res = await fetch(TURNSTILE_VERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(8000) })
    if (!res.ok) return false
    const data = (await res.json()) as { success: boolean, action?: string, hostname?: string }
    if (!data.success) return false
    if (!import.meta.dev && !hostnames.has(data.hostname ?? '')) return false
    if (!action) return true
    return data.action ? data.action === action : import.meta.dev
  }
  catch {
    return false
  }
}

export function turnstileSecret(): string {
  const configured = (useRuntimeConfig() as { turnstileSecretKey?: string }).turnstileSecretKey
  return configured || (import.meta.dev ? DEV_SECRET : '')
}

function turnstileHostnames(): Set<string> {
  const configured = (useRuntimeConfig() as { turnstileHostnames?: string }).turnstileHostnames ?? ''
  return new Set(configured.split(',').map(h => h.trim()).filter(Boolean))
}
