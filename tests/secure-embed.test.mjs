import assert from "node:assert/strict"
import { test } from "node:test"
import { createLocalJWKSet, exportJWK, generateKeyPair, jwtVerify, SignJWT } from "jose"
import { renderSecureEmbed } from "../lib/secure-embed.ts"

const issuer = "https://cloud.google.com/iap"
const audience = "/projects/123/locations/us-east1/services/sigma-test"
const employee = "reader@example.com"
const reportUrl = "https://app.sigmacomputing.com/aeroflow-health/workbook/Test-Abc/element/Card123"
const embedSecret = "test-only-secret-that-is-not-used-anywhere"
const env = {
  IAP_AUDIENCE: audience,
  SIGMA_EMBED_CLIENT_ID: "test-client",
  SIGMA_EMBED_SECRET: embedSecret,
  SIGMA_EMBED_FRAME_ANCESTORS: "https://sites.google.com https://www.gstatic.com",
  SIGMA_EMBED_REPORTS: JSON.stringify({
    "patients-served": { url: reportUrl, viewers: [employee] },
    "private-report": { url: reportUrl, viewers: ["someone-else@example.com"] },
  }),
}
const { privateKey, publicKey } = await generateKeyPair("ES256")
const jwks = createLocalJWKSet({ keys: [{ ...await exportJWK(publicKey), kid: "iap-test" }] })

async function assertion(email, overrides = {}) {
  const now = Math.floor(Date.now() / 1000)
  return new SignJWT({ email, iss: issuer, aud: audience, iat: now, exp: now + 300, ...overrides })
    .setProtectedHeader({ alg: "ES256", kid: "iap-test" })
    .sign(privateKey)
}

function request(token, query = "") {
  return new Request("https://embed.example.com/embed/patients-served" + query, {
    headers: {
      "x-goog-authenticated-user-email": "accounts.google.com:reader@example.com",
      ...(token && { "x-goog-iap-jwt-assertion": token }),
    },
  })
}

async function readEmbedJwt(response) {
  assert.equal(response.status, 200)
  assert.equal(response.headers.get("cache-control"), "private, no-store")
  assert.equal(response.headers.get("referrer-policy"), "no-referrer")
  assert.match(response.headers.get("content-security-policy"), /frame-ancestors https:\/\/sites\.google\.com https:\/\/www\.gstatic\.com/)
  const html = await response.text()
  assert.ok(!html.includes(embedSecret))
  const src = new URL(html.match(/<iframe [^>]*src="([^"]+)"/)[1].replaceAll("&amp;", "&"))
  assert.equal(src.origin + src.pathname, reportUrl)
  assert.equal(src.searchParams.get(":embed"), "true")
  return jwtVerify(src.searchParams.get(":jwt"), new TextEncoder().encode(embedSecret), {
    algorithms: ["HS256"], issuer: "test-client",
  })
}

test("signs a new Sigma URL per load using the authenticated employee and configured report", async () => {
  const token = await assertion(employee)
  const query = "?email=someone-else@example.com&url=https://outside.example.com"
  const first = await readEmbedJwt(await renderSecureEmbed(request(token, query), "patients-served", env, jwks))
  const second = await readEmbedJwt(await renderSecureEmbed(request(token), "patients-served", env, jwks))
  assert.equal(first.protectedHeader.kid, "test-client")
  assert.equal(first.payload.sub, employee)
  assert.ok(first.payload.jti)
  assert.notEqual(first.payload.jti, second.payload.jti)
  assert.equal(first.payload.exp - first.payload.iat, 300)
  assert.equal(first.payload.teams, undefined)
  assert.equal(first.payload.account_type, undefined)
})

test("does not trust an unsigned email header or an assertion for another service", async () => {
  for (const token of [undefined, await assertion(employee, { aud: "/wrong-service" })]) {
    const response = await renderSecureEmbed(request(token), "patients-served", env, jwks)
    assert.equal(response.status, 401)
    assert.doesNotMatch(await response.text(), /<iframe\b/)
  }
})

test("rejects invalid signatures and expired assertions", async () => {
  const valid = await assertion(employee)
  const [header, body, signature] = valid.split(".")
  const wrongSignature = (signature.startsWith("a") ? "b" : "a") + signature.slice(1)
  const expiredAt = Math.floor(Date.now() / 1000) - 120
  for (const token of [
    [header, body, wrongSignature].join("."),
    await assertion(employee, { exp: expiredAt, iat: expiredAt - 300 }),
  ]) {
    const response = await renderSecureEmbed(request(token), "patients-served", env, jwks)
    assert.equal(response.status, 401)
    assert.doesNotMatch(await response.text(), /<iframe\b/)
  }
})

test("enforces per-report access and rejects unknown report keys", async () => {
  const token = await assertion(employee)
  assert.equal((await renderSecureEmbed(request(token), "private-report", env, jwks)).status, 403)
  assert.equal((await renderSecureEmbed(request(token), "unlisted-report", env, jwks)).status, 404)
})

test("rejects external report URLs, embedded tokens, and unsafe framing configuration", async () => {
  const token = await assertion(employee)
  for (const url of ["https://outside.example.com/test", reportUrl + "?%3Ajwt=not-allowed"]) {
    const badReports = JSON.stringify({ "patients-served": { url, viewers: [employee] } })
    const response = await renderSecureEmbed(request(token), "patients-served", {
      ...env, SIGMA_EMBED_REPORTS: badReports,
    }, jwks)
    assert.equal(response.status, 503)
    assert.doesNotMatch(await response.text(), /<iframe\b/)
  }
  const response = await renderSecureEmbed(request(token), "patients-served", {
    ...env, SIGMA_EMBED_FRAME_ANCESTORS: "https://sites.google.com; *",
  }, jwks)
  assert.equal(response.status, 503)
  assert.match(response.headers.get("content-security-policy"), /frame-ancestors 'none'/)
})
