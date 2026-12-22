// Called by a Vercel Cron Job (see vercel.json) each morning. It triggers a
// production rebuild through the project's deploy hook, so posts with a
// future pubDatetime appear on their day without relying on GitHub's
// scheduled workflows, which often start hours late.
//
// Needs two environment variables on the Vercel project (Production):
// - CRON_SECRET: any long random string. Vercel sends it as a Bearer token
//   when it runs the cron job, so nobody else can trigger rebuilds.
// - VERCEL_DEPLOY_HOOK_URL: the project's deploy hook URL for master.
export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ ok: false });
  }

  const hook = process.env.VERCEL_DEPLOY_HOOK_URL;
  if (!hook) {
    return res
      .status(500)
      .json({ ok: false, error: "VERCEL_DEPLOY_HOOK_URL is not set" });
  }

  const response = await fetch(hook, { method: "POST" });
  return res.status(response.ok ? 200 : 502).json({ ok: response.ok });
}
