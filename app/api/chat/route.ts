import { NextResponse } from "next/server"
import { OpenRouter } from "@openrouter/sdk"

import {
  buildInternBotPrompt,
  callGroqChat,
  findRelevantPrograms,
  formatProgramLineForBot,
  getDeterministicChatReply,
  getFallbackAnswer,
  getHiddenPriceReply,
  getWebsiteKnowledge,
  sanitizeBotAnswer,
} from "@/lib/internbot"

const MODELS = [
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3.5-lightning:free",
  "inclusionai/ling-3.0-tiny:free",
]

const MAX_INPUT_CHARS = 1200

type StreamResult = {
  answer: string
  reasoningTokens?: number
}

function getSafeErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Unknown OpenRouter error"
}

async function collectOpenRouterStream(
  openRouter: OpenRouter,
  model: string,
  prompt: ReturnType<typeof buildInternBotPrompt>
): Promise<StreamResult> {
  const stream = await openRouter.chat.send({
    chatRequest: {
      model,
      messages: prompt,
      stream: true as const,
      temperature: 0.45,
      provider: {
        allowFallbacks: true,
      },
    },
  })

  let answer = ""
  let reasoningTokens: number | undefined

  for await (const chunk of stream) {
    const content = chunk.choices[0]?.delta?.content
    if (content) answer += content

    if (chunk.usage?.completionTokensDetails?.reasoningTokens !== undefined) {
      reasoningTokens = chunk.usage.completionTokensDetails.reasoningTokens
    }
  }

  return {
    answer: sanitizeBotAnswer(answer),
    ...(reasoningTokens === undefined ? {} : { reasoningTokens }),
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const rawMessage = typeof body?.message === "string" ? body.message.trim() : ""

    if (!rawMessage) {
      return NextResponse.json(
        {
          ok: false,
          message: "Hey! Type a quick message so I know how to help 😊",
        },
        { status: 400 }
      )
    }

    if (rawMessage.length > MAX_INPUT_CHARS) {
      return NextResponse.json({
        ok: true,
        answer:
          "Whoa, that's a lot to take in at once! 😅 Could you share the key part in a shorter message (under 1,200 characters)? Meanwhile, I can help with courses, fees, internships, or `/enquiry` guidance!",
        source: "local",
      })
    }

    const message = rawMessage

    // 1. Deterministic intent layer (greetings, thanks, bye, small talk, stressed/confused)
    const deterministicReply = getDeterministicChatReply(message)
    if (deterministicReply) {
      return NextResponse.json({
        ok: true,
        answer: deterministicReply,
        source: "local",
      })
    }

    const knowledge = await getWebsiteKnowledge()
    const relevantPrograms = findRelevantPrograms(message, knowledge.programs)
    const context = relevantPrograms.length
      ? relevantPrograms.map(formatProgramLineForBot).join("\n")
      : knowledge.context
    const relevantHasPrice = relevantPrograms.length
      ? relevantPrograms.some((p) => p.price_visible)
      : knowledge.anyPriceVisible
    const asksFeeQuery = /(fee|fees|cost|price|pricing|kitna|kitni|फीस|कीमत|पैसे)/i.test(message)
    const prompt = buildInternBotPrompt(message, context)

    const guardFeeLeak = (text: string): string => {
      if (!relevantHasPrice && (asksFeeQuery || /₹\s*\d/.test(text))) {
        return getHiddenPriceReply(/[\u0900-\u097F]/.test(message))
      }
      return text
    }

    // 2. OpenRouter (3 existing models), only if key is configured
    const openRouterKey =
      process.env.OPENROUTER_API_KEY || process.env.OPEN_ROUTER_API_KEY

    if (openRouterKey) {
      const openRouter = new OpenRouter({
        apiKey: openRouterKey,
      })

      let result: StreamResult | null = null

      for (const model of MODELS) {
        try {
          result = await collectOpenRouterStream(openRouter, model, prompt)
          if (result.answer) break
        } catch (modelError) {
          console.warn(
            `OpenRouter model '${model}' unavailable; trying next backup:`,
            getSafeErrorMessage(modelError)
          )
        }
      }

      const cleanAnswer = sanitizeBotAnswer(result?.answer || "")
      if (cleanAnswer) {
        return NextResponse.json({
          ok: true,
          answer: guardFeeLeak(cleanAnswer),
          source: "openrouter",
          ...(result?.reasoningTokens === undefined
            ? {}
            : { reasoningTokens: result.reasoningTokens }),
        })
      }
    }

    // 3. Groq LLM fallback (native fetch, OpenAI-compatible)
    const groqAnswer = await callGroqChat(prompt)
    if (groqAnswer) {
      return NextResponse.json({
        ok: true,
        answer: guardFeeLeak(groqAnswer),
        source: "groq",
      })
    }

    // 4. Local friendly fallback (final safety net)
    return NextResponse.json(
      {
        ok: true,
        answer: guardFeeLeak(
          getFallbackAnswer(message, knowledge.context, knowledge.programs)
        ),
        source: "local",
      },
      { status: 200 }
    )
  } catch (error) {
    console.error("Chat API error:", getSafeErrorMessage(error))
    return NextResponse.json(
      {
        ok: true,
        answer:
          "Uhh ahh, sorry, something hiccuped on my end 😅 Try asking again in a second, or explore `/courses` and `/enquiry`!",
        source: "local",
      },
      { status: 200 }
    )
  }
}
