"use client"

import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

export default function GeneratedUrlPage() {
  const searchParams = useSearchParams()
  const generatedUrl = searchParams.get("generated")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Set loading to false after a short delay to ensure the iframe has loaded
    const timer = setTimeout(() => setLoading(false), 500)
    return () => clearTimeout(timer)
  }, [])

  // If no URL is provided, show a minimal error
  if (!generatedUrl) {
    return (
      <div className="flex items-center justify-center h-screen w-full">
        <p className="text-red-500">No URL was generated. Please go back and generate a URL first.</p>
      </div>
    )
  }

  return (
    <div className="w-full h-screen overflow-hidden">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-white">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
        </div>
      )}
      <iframe
        src={generatedUrl}
        style={{
          border: "none",
          width: "100%",
          height: "100vh",
          display: loading ? "none" : "block",
        }}
        frameBorder="0"
        allowFullScreen
        onLoad={() => setLoading(false)}
      />
    </div>
  )
}
