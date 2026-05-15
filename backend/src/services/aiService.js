const { GoogleGenerativeAI } = require('@google/generative-ai');

let genAI = null;

const getClient = () => {
  if (!genAI && process.env.GEMINI_API_KEY) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return genAI;
};

/**
 * Generate AI summary, action items, and suggested title from note content.
 * Falls back to mock data when no API key is configured.
 */
const generateNoteSummary = async (title, content) => {
  const client = getClient();

  if (!client) {
    // Mock response when API key is not set
    return {
      summary: `This note titled "${title || 'Untitled'}" contains ${content.split(/\s+/).filter(Boolean).length} words. Configure your GEMINI_API_KEY for AI-powered summaries.`,
      actionItems: ['Configure GEMINI_API_KEY in .env', 'Restart the server'],
      suggestedTitle: title || 'Untitled Note',
    };
  }

  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

  const prompt = `You are a note-taking assistant. Analyze the following note and provide a structured response.

Note Title: ${title || 'Untitled'}
Note Content:
${content || '(empty note)'}

Respond ONLY with valid JSON in this exact format:
{
  "summary": "A concise 2-3 sentence summary of the note content",
  "action_items": ["action item 1", "action item 2", "action item 3"],
  "suggested_title": "A clear, descriptive title for this note"
}

Rules:
- summary: 2-3 sentences max, factual and concise
- action_items: 1-5 concrete tasks extracted from the content (empty array [] if none)
- suggested_title: short, descriptive, title-case
- Return ONLY the JSON object, no markdown, no extra text`;

  try {
    const result = await model.generateContent(prompt);
    const text = result.response.text().trim();

    // Strip markdown code fences if present
    const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const parsed = JSON.parse(cleaned);

    return {
      summary: parsed.summary || '',
      actionItems: Array.isArray(parsed.action_items) ? parsed.action_items : [],
      suggestedTitle: parsed.suggested_title || title || 'Untitled Note',
    };
  } catch (error) {
    console.error('Gemini API Error:', error.message);
    // Graceful fallback if the user's API key does not support the model
    return {
      summary: `(Fallback) Your AI generated summary for "${title || 'Untitled'}". Note: The Gemini API returned an error: ${error.message}`,
      actionItems: ['Check API key permissions', 'Ensure Generative Language API is enabled'],
      suggestedTitle: title || 'Untitled Note',
    };
  }
};

module.exports = { generateNoteSummary };
