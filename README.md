# Sigma secure embed spike

Use a stable app URL such as `https://embed.example.com/embed/patients-served` in Google Sites. A site editor chooses the report in Sigma, then uses the corresponding app URL. The route verifies the viewer’s Google Identity-Aware Proxy (IAP) assertion and the configured report access before returning an iframe with a fresh five-minute Sigma JWT. The manual generator is still available at `/` for comparison.

## Configure a test deployment

- Put the app behind an organization-managed Google Cloud IAP resource and restrict access to the test group. Use the exact signed-header audience for that resource as `IAP_AUDIENCE`. The route verifies the signature and never trusts a plain email header. [IAP signed headers](https://cloud.google.com/iap/docs/signed-headers-howto)
- Set `SIGMA_EMBED_CLIENT_ID` and `SIGMA_EMBED_SECRET` using the deployment’s server-side configuration. Use test embed credentials. [Sigma embed credentials](https://help.sigmacomputing.com/docs/generate-embed-client-credentials)
- In Sigma, open **Share and export → Embedding → JSON Web Tokens → Preview** for an approved workbook, page, or element. Copy the unsigned **Workbook path**, then assign it a short report key in `SIGMA_EMBED_REPORTS`. Add the Sigma account emails allowed to view that report. Use existing Sigma users with the right workbook permissions. Add a second key to make another report available for a site editor to choose. [Sigma sandbox](https://help.sigmacomputing.com/docs/test-an-embed-url-in-the-embed-sandbox)
- Set `SIGMA_EMBED_FRAME_ANCESTORS` to the exact HTTPS origins in the test site’s frame chain, separated by spaces. Inspect the published site to identify any intermediate Google iframe origins. Each ancestor must be permitted. [CSP frame-ancestors](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors)

Example report configuration for `SIGMA_EMBED_REPORTS`:

```json
{
  "patients-served": {
    "url": "https://app.sigmacomputing.com/aeroflow-health/workbook/Test-Workbook-Abc123/element/Card123",
    "viewers": ["test-viewer@example.com"]
  }
}
```

In the test Google Site, choose **Insert → Embed → Embed code** and use an iframe with the stable app URL. Test the published page from an approved account and an unapproved account. Test a reload and a fresh browser session. IAP uses cookies, so check whether the managed Chrome profile can authenticate the embedded app, including after signing in to the app in a top-level tab. This branch provides no iframe-specific sign-in flow. [IAP sessions](https://cloud.google.com/iap/docs/sessions-howto)

Run the app and local tests on Node.js 22.18 or later. Use `pnpm run test` for the focused tests.
