import { GoogleGenerativeAI } from '@google/generative-ai';

/**
 * AIService (Pattern: Adapter)
 * Uses Google Gemini (gemini-2.5-flash) to analyze raw interaction text.
 * Lazy-initializes so the server starts fine even without an API key.
 */
class AIService {
  constructor() {
    this._genAI = null;
    this._model = null;
  }

  /** @private */
  _getModel() {
    if (this._model) return this._model;
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error(
        'AI features are not configured. Please add GEMINI_API_KEY to your backend .env file and restart the server.'
      );
    }
    this._genAI = new GoogleGenerativeAI(apiKey);
    // Use gemini-2.5-flash and ask for plain text (we parse JSON manually from the content)
    this._model = this._genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
    });
    return this._model;
  }

  /**
   * Analyze raw interaction text and return structured metadata.
   */
  async analyzeInteraction(rawText, contactName = '') {
    const model = this._getModel();

    const prompt = `You are an assistant that extracts structured data from relationship interaction notes.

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

    // Timeout: abort if Gemini takes more than 25 seconds
    const timeoutMs = 25000;
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('AI analysis timed out. Please try again.')), timeoutMs)
    );

    try {
      const result = await Promise.race([
        model.generateContent(prompt),
        timeoutPromise,
      ]);
      const rawResponse = result.response.text().trim();
      const cleaned = rawResponse
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      return this._normalize(parsed, rawText);
    } catch (error) {
      if (error.message.includes('GEMINI_API_KEY') || error.message.includes('AI features') || error.message.includes('timed out')) {
        throw error;
      }
      console.error('[AIService] Gemini analysis failed:', error.message);
      throw new Error(`AI analysis failed: ${error.message}`);
    }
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
    return !!process.env.GEMINI_API_KEY;
  }
}

export default new AIService();
