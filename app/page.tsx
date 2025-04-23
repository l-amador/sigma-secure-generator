"use client"

import type React from "react"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { generateEmbedUrl } from "@/app/actions"
import { useRouter } from "next/navigation"

export default function SigmaEmbedApp() {
  const router = useRouter()
  const [formData, setFormData] = useState({
    embedPath: "",
    embedSecret:
      "",
    email: "luis@aeroflowinc.com",
    externalUserId: "1",
    externalUserTeam: "Aeroflow_Intranet_Team",
    accountType: "embedUser",
    mode: "userbacked",
    sessionLength: "3600",
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      const result = await generateEmbedUrl(formData)
      if (result.error) {
        setError(result.error)
      } else {
        // Redirect to the URL display page with the generated URL
        router.push(`/url?generated=${encodeURIComponent(result.url)}`)
      }
    } catch (err) {
      setError("Failed to generate embed URL. Please check your inputs and try again.")
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container mx-auto py-10 px-4">
      <h1 className="text-3xl font-bold text-center mb-8">Sigma Computing Embed URL Generator</h1>

      <Card className="max-w-4xl mx-auto">
        <CardHeader>
          <CardTitle>Sigma Embed Configuration</CardTitle>
          <CardDescription>Enter your Sigma Computing embed configuration details</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="embedPath">Embed Path</Label>
              <Input
                id="embedPath"
                value={formData.embedPath}
                onChange={(e) => handleChange("embedPath", e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="embedSecret">Embed Secret</Label>
              <Input
                id="embedSecret"
                type="password"
                value={formData.embedSecret}
                onChange={(e) => handleChange("embedSecret", e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="clientId">Client ID</Label>
              <Input
                id="clientId"
                value={formData.clientId}
                onChange={(e) => handleChange("clientId", e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleChange("email", e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="externalUserId">External User ID</Label>
                <Input
                  id="externalUserId"
                  value={formData.externalUserId}
                  onChange={(e) => handleChange("externalUserId", e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="externalUserTeam">External User Team</Label>
                <Input
                  id="externalUserTeam"
                  value={formData.externalUserTeam}
                  onChange={(e) => handleChange("externalUserTeam", e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="accountType">Account Type</Label>
                <Input
                  id="accountType"
                  value={formData.accountType}
                  onChange={(e) => handleChange("accountType", e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="mode">Mode</Label>
                <Input
                  id="mode"
                  value={formData.mode}
                  onChange={(e) => handleChange("mode", e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="sessionLength">Session Length (seconds)</Label>
                <Input
                  id="sessionLength"
                  type="number"
                  value={formData.sessionLength}
                  onChange={(e) => handleChange("sessionLength", e.target.value)}
                  required
                />
              </div>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
          </CardContent>

          <CardFooter>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Generating..." : "Generate Embed URL"}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
