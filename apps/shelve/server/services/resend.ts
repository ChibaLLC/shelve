import { type CreateEmailOptions, Resend } from 'resend'
import { render } from '@vue-email/render'
import type { H3Event } from 'h3'
import welcomeEmail from '~~/server/emails/welcomeEmail.vue'
import verifyOtp from '~~/server/emails/verifyOtp.vue'
import teamInvitation from '~~/server/emails/teamInvitation.vue'
import { type EmailProvider, getEmailProvider } from '@primaldinn/unemail'

interface CloudflareSendEmailBinding {
  send(message: {
    from: string
    to: string
    subject: string
    text: string
    html?: string
  }): Promise<unknown>
}

function resolveCloudflareEmailBinding(event?: H3Event): CloudflareSendEmailBinding | null {
  const cfEnv = (event?.context as { cloudflare?: { env?: { EMAIL?: CloudflareSendEmailBinding } } } | undefined)?.cloudflare?.env
  if (cfEnv?.EMAIL && typeof cfEnv.EMAIL.send === 'function') return cfEnv.EMAIL
  const globalEnv = (globalThis as { __env__?: { EMAIL?: CloudflareSendEmailBinding } }).__env__
  if (globalEnv?.EMAIL && typeof globalEnv.EMAIL.send === 'function') return globalEnv.EMAIL
  return null
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export class EmailService {
  private readonly resend: Resend | null = null
  private readonly cloudflareEmail: CloudflareSendEmailBinding | null = null
  private readonly provider: EmailProvider | null = null
  private readonly SENDER: string

  constructor(event?: H3Event) {
    let activeEvent = event
    if (!activeEvent) {
      try {
        activeEvent = useEvent()
      } catch {
        activeEvent = undefined
      }
    }
    const config = useRuntimeConfig(activeEvent)
    const providerName = String(config.email?.provider || '').trim().toLowerCase()
    const cfBinding = resolveCloudflareEmailBinding(activeEvent)

    if (config.private.resendApiKey) {
      this.resend = new Resend(config.private.resendApiKey)
    } else if (providerName === 'cloudflare' || (!providerName && cfBinding)) {
      if (!cfBinding) {
        throw createError({
          statusCode: 500,
          statusMessage: 'NUXT_EMAIL_PROVIDER=cloudflare requires the Cloudflare EMAIL send_email binding',
        })
      }
      this.cloudflareEmail = cfBinding
    } else if (providerName && providerName !== 'console') {
      this.provider = getEmailProvider(providerName)
    }
    this.SENDER = config.private.senderEmail || 'Shelve <noreply@shelve.cloud>'
  }

  private get hasTransport() {
    return !!(this.resend || this.cloudflareEmail || this.provider)
  }

  async sendOtp(email: string, otp: string, redirectUrl: string): Promise<void> {
    if (!this.hasTransport) {
      console.warn('No email provider configured; OTP code logged in development mode.')
      console.log('Development mode: OTP code is', otp)
      return
    }

    const template = await this.generateOtpTemplate(otp, redirectUrl)
    try {
      await this.sendMail({
        from: this.SENDER,
        to: [email],
        subject: 'Your Shelve Login Code',
        text: `Your Shelve login code is: ${otp}\n\nOr sign in directly: ${redirectUrl}`,
        html: template,
      })
      console.log('OTP email sent')
    } catch (error) {
      console.log('Error sending OTP email: ', error)
      throw error
    }
  }

  async sendWelcomeEmail(email: string, username: string, appUrl: string): Promise<void> {
    if (!this.hasTransport) {
      console.warn('No email provider configured; skipping welcome email.')
      return
    }

    try {
      // Inside the try: a welcome email that can't be sent must not fail the sign-up.
      const template = await this.generateWelcomeTemplate(username, appUrl)
      await this.sendMail({
        from: this.SENDER,
        to: [email],
        subject: 'Welcome to Shelve!',
        text: `Welcome to Shelve, ${username}!\n\nOpen Shelve: ${appUrl}`,
        html: template,
      })
      console.log('Welcome email sent')
    } catch (error) {
      console.log('Error sending welcome email: ', error)
    }
  }

  private async generateOtpTemplate(otp: string, redirectUrl: string): Promise<string> {
    try {
      return await render(verifyOtp, { otp, redirectUrl })
    } catch (error) {
      console.error(error)
      return `<h1>OTP: ${otp}</h1>`
    }
  }

  private async generateWelcomeTemplate(username: string, _appUrl: string): Promise<string> {
    try {
      return await render(welcomeEmail, { name: username })
    } catch (error) {
      console.error(error)
      return `<h1>Welcome to Shelve, ${username}!</h1>`
    }
  }

  async sendInvitationEmail(options: {
    email: string
    teamName: string
    inviterName: string
    role: string
    inviteUrl: string
  }): Promise<void> {
    const { email, teamName, inviterName, role, inviteUrl } = options

    if (!this.hasTransport) {
      console.warn('No email provider configured; invitation URL logged in development mode.')
      console.log('Development mode: Invitation URL is', inviteUrl)
      return
    }

    const template = await this.generateInvitationTemplate(teamName, inviterName, role, inviteUrl)
    try {
      await this.sendMail({
        from: this.SENDER,
        to: [email],
        subject: `You've been invited to join ${teamName} on Shelve`,
        text: `${inviterName} invited you to join ${teamName} on Shelve as ${role}.\n\nAccept invitation: ${inviteUrl}`,
        html: template,
      })
      console.log('Invitation email sent to', email)
    } catch (error) {
      console.log('Error sending invitation email: ', error)
      throw error
    }
  }

  private async generateInvitationTemplate(
    teamName: string,
    inviterName: string,
    role: string,
    inviteUrl: string,
  ): Promise<string> {
    try {
      return await render(teamInvitation, { teamName, inviterName, role, inviteUrl })
    } catch {
      return `<h1>You've been invited to join ${teamName} on Shelve</h1><p><a href="${inviteUrl}">Accept Invitation</a></p>`
    }
  }

  private async sendMail(payload: CreateEmailOptions) {
    if (this.resend) {
      await this.resend.emails.send(payload)
    } else if (this.cloudflareEmail) {
      const recipients = Array.isArray(payload.to) ? payload.to : [payload.to]
      const html = typeof payload.html === 'string' ? payload.html : undefined
      const text = typeof payload.text === 'string' && payload.text.trim()
        ? payload.text
        : html
          ? stripHtml(html)
          : payload.subject
      for (const to of recipients) {
        await this.cloudflareEmail.send({
          from: payload.from,
          to,
          subject: payload.subject,
          text,
          ...(html ? { html } : {}),
        })
      }
    } else if (this.provider) {
      await this.provider.send(payload)
    }
  }
}
