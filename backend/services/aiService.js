import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * AIService (Pattern: Adapter + Strategy)
 * 
 * Primary: Groq Cloud (openai/gpt-4o-mini) via OpenAI-compatible SDK
 * Fallback: Google Gemini (gemini-2.5-flash) when Groq hits rate limits
 * 
 * Lazy-initializes both clients so the server starts even without keys.
 */
class AIService {
  constructor() {
    this._groqClient = null;
    this._geminiModel = null;
  }

  /** @private - Groq uses the OpenAI SDK pointed at Groq's endpoint */
  _getGroqClient() {
    if (this._groqClient) return this._groqClient;
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) throw new Error('GROQ_API_KEY not configured');
    this._groqClient = new OpenAI({
      apiKey,
      baseURL: 'https://api.groq.com/openai/v1',
    });
    return this._groqClient;
  }

  /** @private - Gemini fallback */
  _getGeminiModel() {
    if (this._geminiModel) return this._geminiModel;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error('GEMINI_API_KEY not configured');
    const genAI = new GoogleGenerativeAI(apiKey);
    this._geminiModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    return this._geminiModel;
  }

  /**
   * Build the shared prompt for both providers.
   * @private
   */
  _buildPrompt(rawText, contactName) {
    return `You are an assistant that extracts structured data from relationship interaction notes.

Return ONLY a raw JSON object (no markdown, no code fences, no explanation) with these exact fields:
{
  "summary": "1-2 sentence professional summary (max 150 chars)",
  "tags": ["tag1", "tag2"],
  "entities": ["entity1", "entity2"],
  "detectedDate": "YYYY-MM-DD or null",
  "interactionType": "meeting|email|note|call",
  "hasFollowUp": true or false,
  "followUpNote": "Short follow-up action or null"
}

Rules:
- tags: 2-5 relevant topics like Budget, FollowUp, Hiring, Strategy, ProjectUpdate, Technical, Onboarding
- entities: people names, project names, tools, companies mentioned (NOT the main contact)
- detectedDate: parse relative dates like "yesterday", "next Tuesday" relative to today ${new Date().toISOString().split('T')[0]}
- interactionType: infer from context, default to "note"
- hasFollowUp: set true if the note mentions follow-up intent, future meeting, action items, "will", "need to", "should", "next week", "remind", "send", "schedule", "call back", "check in", etc.
- followUpNote: if hasFollowUp is true, a short (max 60 chars) description of the follow-up action. Otherwise null.

Contact: ${contactName || 'Unknown'}
Today: ${new Date().toISOString().split('T')[0]}
Note: "${rawText}"`;
  }

  /**
   * Analyze raw interaction text and return structured metadata.
   * Tries Groq first, falls back to Gemini on rate limit (429) or error.
   */
  async analyzeInteraction(rawText, contactName = '') {
    const prompt = this._buildPrompt(rawText, contactName);
    const timeoutMs = 25000;

    // ── 1. Try Groq (Primary) ─────────────────────────────────────────────
    try {
      const groq = this._getGroqClient();
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Groq timed out')), timeoutMs)
      );
      const groqPromise = groq.chat.completions.create({
        model: 'openai/gpt-oss-120b',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.2,
      });

      const completion = await Promise.race([groqPromise, timeoutPromise]);
      const rawResponse = completion.choices[0]?.message?.content?.trim() || '';
      const parsed = JSON.parse(this._cleanJson(rawResponse));
      console.log('[AIService] Groq analysis succeeded.');
      return this._normalize(parsed, rawText);
    } catch (groqErr) {
      // Rate limit, quota, or any error — fall through to Gemini
      const isRateLimit = groqErr?.status === 429 || groqErr?.message?.includes('rate') || groqErr?.message?.includes('timed out');
      console.warn(`[AIService] Groq ${isRateLimit ? 'rate-limited' : 'failed'}: ${groqErr.message}. Falling back to Gemini...`);
    }

    // ── 2. Fallback to Gemini ─────────────────────────────────────────────
    try {
      const model = this._getGeminiModel();
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('AI analysis timed out. Please try again.')), timeoutMs)
      );
      const result = await Promise.race([model.generateContent(prompt), timeoutPromise]);
      const rawResponse = result.response.text().trim();
      const parsed = JSON.parse(this._cleanJson(rawResponse));
      console.log('[AIService] Gemini fallback analysis succeeded.');
      return this._normalize(parsed, rawText);
    } catch (geminiErr) {
      if (geminiErr.message.includes('timed out') || geminiErr.message.includes('AI features')) {
        throw geminiErr;
      }
      console.error('[AIService] Both Groq and Gemini failed:', geminiErr.message);
      throw new Error(`AI analysis failed: ${geminiErr.message}`);
    }
  }

  /** @private — strip ```json ... ``` fences */
  _cleanJson(raw) {
    return raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
  }

  /** @private */
  _normalize(parsed, rawText) {
    return {
      summary: (parsed.summary || rawText.substring(0, 150)).trim(),
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.slice(0, 8).map(t => String(t).trim()).filter(Boolean)
        : [],
      entities: Array.isArray(parsed.entities)
        ? parsed.entities.slice(0, 10).map(e => String(e).trim()).filter(Boolean)
        : [],
      detectedDate: this._parseDate(parsed.detectedDate),
      interactionType: ['meeting', 'email', 'note', 'call'].includes(parsed.interactionType)
        ? parsed.interactionType
        : 'note',
      hasFollowUp: parsed.hasFollowUp === true,
      followUpNote: parsed.hasFollowUp && parsed.followUpNote
        ? String(parsed.followUpNote).trim().substring(0, 80)
        : null,
    };
  }

  /** @private */
  _parseDate(dateStr) {
    if (!dateStr || dateStr === 'null') return null;
    try {
      const d = new Date(dateStr);
      return isNaN(d.getTime()) ? null : d.toISOString();
    } catch {
      return null;
    }
  }

  isConfigured() {
    return !!(process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY);
  }
}

export default new AIService();
