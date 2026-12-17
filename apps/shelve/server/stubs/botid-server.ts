/** Cloudflare Workers stub for Vercel's botid/server (Vercel-only Next.js/Vercel runtime helper). */
export async function checkBotId() {
  return {
    isBot: false,
    isVerifiedBot: false,
    isHuman: true,
    bypassed: true,
  }
}
