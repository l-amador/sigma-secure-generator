import { renderSecureEmbed } from "@/lib/secure-embed"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: Request, { params }: { params: Promise<{ report: string }> }) {
  const { report } = await params
  return renderSecureEmbed(request, report)
}
