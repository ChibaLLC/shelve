import { type CreateEmailOptions, Resend } from 'resend'
import { render } from '@vue-email/render'
import type { H3Event } from 'h3'
import welcomeEmail from '~~/server/emails/welcomeEmail.vue'
import verifyOtp from '~~/server/emails/verifyOtp.vue'
import teamInvitation from '~~/server/emails/teamInvitation.vue'
import { type EmailProvider, getEmailProvider } from '@primaldinn/unemail'

export class EmailService {
  private readonly resend: Resend | null = null
  private readonly provider: EmailProvider | null = null
  private readonly SENDER: string

  constructor(event?: H3Event) {
    const config = useRuntimeConfig(event)
    if (config.private.resendApiKey) {
      this.resend = new Resend(config.private.resendApiKey)
    } else if (config.email?.provider && config.email.provider !== 'console') {
      this.provider = getEmailProvider(config.email.provider)
    }
    this.SENDER = config.private.senderEmail || 'Shelve <noreply@shelve.cloud>'
  }

  private get hasTransport() {
    return !!(this.resend || this.provider)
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
    } else if (this.provider) {
      await this.provider.send(payload)
    }
  }
}
