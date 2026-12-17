import { hasOwnProperties } from '@utils'

type Config = ReturnType<typeof useRuntimeConfig>

type WithNodeMailer = {private: {smtp: NonNullable<Config['private']['smtp']>}}

export function isNodemailer(env: any): env is WithNodeMailer {
  if (env.private.resendApiKey) {
    return false
  }

  return hasOwnProperties<Config['private']['smtp']>(env?.private?.smtp, ['host', 'pass', 'user'])
}

export default defineEventHandler((event) => {
  const config = useRuntimeConfig(event)
  const isGithubEnabled = !!(
    config.oauth.github.clientSecret && config.oauth.github.clientId
  )
  const isGoogleEnabled = !!(
    config.oauth.google.clientSecret && config.oauth.google.clientId
  )
  const isEmailEnabled = isNodemailer(config) || !!config.private.resendApiKey || !!config.email?.provider

  return {
    isGoogleEnabled,
    isGithubEnabled,
    isEmailEnabled,
  }
})
