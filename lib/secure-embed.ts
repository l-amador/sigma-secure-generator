import { randomUUID } from "node:crypto"
import { createRemoteJWKSet, jwtVerify, SignJWT, type JWTVerifyGetKey } from "jose"

const iapIssuer = "https://cloud.google.com/iap"
const iapKeys = createRemoteJWKSet(new URL("https://www.gstatic.com/iap/verify/public_key-jwk"))
const sigmaOrigin = "https://app.sigmacomputing.com"
const sigmaWorkbookPath = /^\/aeroflow-health\/workbook\/[a-z0-9_.~-]+(?:\/tag\/[a-z0-9_.~-]+)?(?:\/(?:page|element)\/[a-z0-9_.~-]+)?$/i
const reportKey = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const emailAddress = /^[a-z0-9][a-z0-9.+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i
const sigmaSessionSeconds = 300

function frameAncestors(value: string | undefined) {
  if (!value?.trim()) return null

  const origins = value.trim().split(/\s+/)
  for (const origin of origins) {
    const url = URL.parse(origin)
    if (url?.protocol !== "https:" || url.origin !== origin) return null
  }
  return origins.join(" ")
}

function readReport(catalog: string | undefined, key: string) {
  const reports: unknown = JSON.parse(catalog ?? "null")
  if (!reports || typeof reports !== "object" || Array.isArray(reports)) {
    throw new Error("Missing report configuration")
  }
  if (!reportKey.test(key) || !Object.hasOwn(reports, key)) return null

  const report = (reports as Record<string, unknown>)[key]
  if (!report || typeof report !== "object" || !("url" in report) || !("viewers" in report)) {
    throw new Error("Invalid report configuration")
  }
  const { url, viewers } = report
  const target = typeof url === "string" ? URL.parse(url) : null
  if (
    !target || target.origin !== sigmaOrigin || !sigmaWorkbookPath.test(target.pathname) ||
    target.username || target.password || target.search || target.hash ||
    !Array.isArray(viewers) || !viewers.length ||
    viewers.some((viewer) => typeof viewer !== "string" || !emailAddress.test(viewer))
  ) {
    throw new Error("Invalid report configuration")
  }

  return { target, viewers: viewers.map((viewer: string) => viewer.toLowerCase()) }
}

function htmlResponse(body: string, status: number, ancestors = "'none'") {
  const document = [
    '<!doctype html><html lang="en"><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<title>Sigma report</title>',
    '<style>html,body{height:100%;margin:0}body{font:16px system-ui,sans-serif}',
    'iframe{display:block;width:100%;height:100%;border:0}',
    'main{padding:1rem}</style>',
    '<body>', body, '</body></html>',
  ].join("")

  return new Response(document, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": [
        "default-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "style-src 'unsafe-inline'",
        "frame-src " + sigmaOrigin,
        "frame-ancestors " + ancestors,
      ].join("; "),
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    },
  })
}

/** Renders a fresh Sigma iframe only for a verified IAP identity approved for the selected report. */
export async function renderSecureEmbed(
  request: Request,
  key: string,
  env: NodeJS.ProcessEnv = process.env,
  getIapKey: JWTVerifyGetKey = iapKeys,
) {
  const ancestors = frameAncestors(env.SIGMA_EMBED_FRAME_ANCESTORS)
  const unavailable = () => htmlResponse("<main>The report is unavailable.</main>", 503, ancestors ?? "'none'")
  const audience = env.IAP_AUDIENCE?.trim()
  const clientId = env.SIGMA_EMBED_CLIENT_ID?.trim()
  const secret = env.SIGMA_EMBED_SECRET
  if (!ancestors || !audience || !clientId || !secret?.trim()) return unavailable()

  const unauthenticated = () => htmlResponse("<main>Sign in with your work account to view this report.</main>", 401, ancestors)
  const assertion = request.headers.get("x-goog-iap-jwt-assertion")
  if (!assertion) return unauthenticated()

  let email: string
  try {
    const { payload } = await jwtVerify(assertion, getIapKey, {
      algorithms: ["ES256"],
      issuer: iapIssuer,
      audience,
      requiredClaims: ["iat", "exp", "email"],
      clockTolerance: 30,
      maxTokenAge: 600,
    })
    if (
      payload.aud !== audience || typeof payload.email !== "string" ||
      !emailAddress.test(payload.email) || typeof payload.iat !== "number" ||
      typeof payload.exp !== "number" || payload.exp - payload.iat > 660 ||
      payload.exp <= payload.iat
    ) return unauthenticated()

    email = payload.email.toLowerCase()
  } catch {
    return unauthenticated()
  }

  try {
    const report = readReport(env.SIGMA_EMBED_REPORTS, key)
    if (!report) return htmlResponse("<main>This report could not be found.</main>", 404, ancestors)
    if (!report.viewers.includes(email)) {
      return htmlResponse("<main>You do not have access to this report.</main>", 403, ancestors)
    }

    const now = Math.floor(Date.now() / 1000)
    const jwt = await new SignJWT({})
      .setProtectedHeader({ alg: "HS256", kid: clientId })
      .setIssuer(clientId)
      .setSubject(email)
      .setJti(randomUUID())
      .setIssuedAt(now)
      .setExpirationTime(now + sigmaSessionSeconds)
      .sign(new TextEncoder().encode(secret))

    report.target.searchParams.set(":jwt", jwt)
    report.target.searchParams.set(":embed", "true")
    const src = report.target.href.replaceAll("&", "&amp;").replaceAll('"', "&quot;")
    return htmlResponse(
      '<iframe title="Sigma report" src="' + src + '" referrerpolicy="no-referrer" allowfullscreen></iframe>',
      200,
      ancestors,
    )
  } catch {
    return unavailable()
  }
}
