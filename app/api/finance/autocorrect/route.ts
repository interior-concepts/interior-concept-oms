import { NextRequest, NextResponse } from 'next/server'
import { requireAccountsOrAdmin } from '@/lib/advance-service'
import { suggestEnglishCorrection } from '@/lib/english-autocorrect'

export const runtime = 'nodejs'
export const preferredRegion = 'sin1'
export const dynamic = 'force-dynamic'

async function tryAiCorrection(text: string): Promise<string | null> {
  const geminiKey =
    process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY

  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(4000),
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Correct only English spelling, grammar, and capitalization in this accounting transaction description. Keep names, numbers, codes, and meaning unchanged. Return ONLY the corrected sentence with no quotes or explanation.\n\nText: ${text}`,
                  },
                ],
              },
            ],
            generationConfig: { temperature: 0.1, maxOutputTokens: 120 },
          }),
        },
      )
      if (res.ok) {
        const json = (await res.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> }
          }>
        }
        const out = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
        if (out && out.length > 0 && out.length < text.length * 2 + 40) {
          return out
        }
      }
    } catch {
      // Fall back to deterministic engine
    }
  }

  return null
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAccountsOrAdmin()
    if (!authResult.ok) return authResult.response

    const body = (await request.json()) as { text?: string }
    const text = typeof body.text === 'string' ? body.text : ''

    if (!text.trim() || text.trim().length < 3) {
      return NextResponse.json({
        success: true,
        data: {
          original: text,
          suggested: text,
          hasChanges: false,
          changes: [],
        },
      })
    }

    const localResult = suggestEnglishCorrection(text)
    const aiSuggested = await tryAiCorrection(text)

    if (aiSuggested && aiSuggested !== text.trim()) {
      return NextResponse.json({
        success: true,
        data: {
          original: text,
          suggested: aiSuggested,
          hasChanges: aiSuggested !== text,
          changes: localResult.changes,
        },
      })
    }

    return NextResponse.json({
      success: true,
      data: localResult,
    })
  } catch (error: unknown) {
    console.error('[POST /api/finance/autocorrect] failed', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return NextResponse.json({ success: false, error: message }, { status: 500 })
  }
}
