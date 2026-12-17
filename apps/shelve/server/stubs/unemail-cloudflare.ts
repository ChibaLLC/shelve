import type { EmailMessage, EmailProvider, EmailResult } from '@primaldinn/unemail'

/**
 * Cloudflare Workers-compatible subset of `@primaldinn/unemail`.
 * Avoids pulling in `nodemailer` / Node CJS `require('url')` at Worker boot time.
 */
export function getSelectedEmailProviderName(): string | undefined {
  return process.env.NUXT_EMAIL_PROVIDER || process.env.EMAIL_PROVIDER || undefined
}

export function getEmailProvider(providerName?: string): EmailProvider {
  const name = (providerName || getSelectedEmailProviderName() || 'console').toLowerCase()

  if (name === 'postal') {
    const apiUrl = (process.env.POSTAL_API_URL || '').replace(/\/+$/, '')
    const apiKey = process.env.POSTAL_SERVER_API_KEY || ''
    const endpoint = /\/api\/v1\/send\/message$/i.test(apiUrl)
      ? apiUrl
      : /\/api\/v1$/i.test(apiUrl)
        ? `${apiUrl}/send/message`
        : `${apiUrl}/api/v1/send/message`
    return {
      name: 'postal',
      async send(message: EmailMessage): Promise<EmailResult> {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Server-API-Key': apiKey },
          body: JSON.stringify({
            from: message.from,
            to: Array.isArray(message.to) ? message.to : [message.to],
            subject: message.subject,
            ...(message.text ? { plain_body: message.text } : {}),
            ...(message.html ? { html_body: message.html } : {}),
          }),
        })
        if (!res.ok) return { success: false, error: `Postal HTTP ${res.status}` }
        const data = await res.json() as { status?: string; data?: { message_id?: string } }
        return { success: data.status === 'success', messageId: data.data?.message_id }
      },
    }
  }

  return {
    name,
    async send(message: EmailMessage): Promise<EmailResult> {
      console.log(`[unemail:${name}]`, { to: message.to, subject: message.subject })
      return { success: true }
    },
  }
}

export type { EmailMessage, EmailProvider, EmailResult }
