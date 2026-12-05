"use client"

import React, { useEffect, useState } from "react"
import { Check, Sparkles, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { suggestEnglishCorrection } from "@/lib/english-autocorrect"

interface ParticularsAutoCorrectInputProps {
  value: string
  onChange: (nextValue: string) => void
  multiline?: boolean
  placeholder?: string
  required?: boolean
  className?: string
  rows?: number
}

export function ParticularsAutoCorrectInput({
  value,
  onChange,
  multiline = false,
  placeholder,
  required,
  className,
  rows = 2,
}: ParticularsAutoCorrectInputProps) {
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const [ignoredText, setIgnoredText] = useState<string | null>(null)

  useEffect(() => {
    const trimmed = value.trim()
    if (trimmed.length < 3 || ignoredText === value) {
      return
    }

    // Immediate local spell/grammar check after a short typing pause
    const localTimer = window.setTimeout(() => {
      const local = suggestEnglishCorrection(value)
      if (local.hasChanges && local.suggested !== value) {
        setSuggestion(local.suggested)
      } else {
        setSuggestion(null)
      }
    }, 300)

    // Optional server/AI grammar refinement after a slightly longer pause
    const controller = new AbortController()
    const remoteTimer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/finance/autocorrect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({ text: value }),
        })
        if (!res.ok) return
        const json = (await res.json()) as {
          success?: boolean
          data?: { suggested?: string; hasChanges?: boolean }
        }
        if (
          json.success &&
          json.data?.hasChanges &&
          json.data.suggested &&
          json.data.suggested !== value
        ) {
          setSuggestion(json.data.suggested)
        }
      } catch {
        // Ignore abort / network errors; local check already ran
      }
    }, 650)

    return () => {
      window.clearTimeout(localTimer)
      window.clearTimeout(remoteTimer)
      controller.abort()
    }
  }, [value, ignoredText])

  const handleAccept = () => {
    if (!suggestion) return
    onChange(suggestion)
    setIgnoredText(suggestion)
    setSuggestion(null)
  }

  const handleIgnore = () => {
    setIgnoredText(value)
    setSuggestion(null)
  }

  return (
    <div className="space-y-1.5">
      {multiline ? (
        <Textarea
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            if (ignoredText !== null && e.target.value !== ignoredText) {
              setIgnoredText(null)
            }
            onChange(e.target.value)
          }}
          required={required}
          className={className}
          rows={rows}
        />
      ) : (
        <Input
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            if (ignoredText !== null && e.target.value !== ignoredText) {
              setIgnoredText(null)
            }
            onChange(e.target.value)
          }}
          required={required}
          className={className}
        />
      )}

      {value.trim().length >= 3 && suggestion && suggestion !== value && ignoredText !== value && (
        <div className="rounded-md border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-muted-foreground mr-1">Suggestion:</span>
              <span className="font-medium text-foreground break-words">{suggestion}</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
            <Button
              type="button"
              size="sm"
              variant="default"
              className="h-6 px-2 text-[11px] gap-1"
              onClick={handleAccept}
            >
              <Check className="w-3 h-3" />
              Accept
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-[11px] gap-1 text-muted-foreground"
              onClick={handleIgnore}
            >
              <X className="w-3 h-3" />
              Ignore
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
