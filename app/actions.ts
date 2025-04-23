"use server"

import crypto from "crypto"

type EmbedFormData = {
  embedPath: string
  embedSecret: string
  clientId: string
  email: string
  externalUserId: string
  externalUserTeam: string
  accountType: string
  mode: string
  sessionLength: string
}

export async function generateEmbedUrl(formData: EmbedFormData) {
  try {
    // Validate inputs
    if (!formData.embedPath || !formData.embedSecret || !formData.clientId) {
      return { error: "Missing required configuration parameters" }
    }

    // Generate a unique nonce using crypto's UUID
    const nonce = crypto.randomUUID()
    let searchParams = `?:nonce=${nonce}`

    // Construct required search parameters
    searchParams += `&:client_id=${formData.clientId}`
    searchParams += `&:email=${encodeURIComponent(formData.email)}`
    searchParams += `&:external_user_id=${encodeURIComponent(formData.externalUserId)}`
    searchParams += `&:external_user_team=${encodeURIComponent(formData.externalUserTeam)}`
    searchParams += `&:account_type=${encodeURIComponent(formData.accountType)}`
    searchParams += `&:mode=${encodeURIComponent(formData.mode)}`
    searchParams += `&:session_length=${encodeURIComponent(formData.sessionLength)}`
    searchParams += `&:time=${Math.floor(new Date().getTime() / 1000)}`

    // Construct the URL with search parameters and generate a signature
    const URL_WITH_SEARCH_PARAMS = formData.embedPath + searchParams
    const SIGNATURE = crypto
      .createHmac("sha256", Buffer.from(formData.embedSecret, "utf8"))
      .update(Buffer.from(URL_WITH_SEARCH_PARAMS, "utf8"))
      .digest("hex")

    const URL_TO_SEND = `${URL_WITH_SEARCH_PARAMS}&:signature=${SIGNATURE}`

    return { url: URL_TO_SEND }
  } catch (error) {
    console.error("Error generating embed URL:", error)
    return { error: "Failed to generate embed URL" }
  }
}
