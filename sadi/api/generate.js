module.exports = async (req, res) => {
    // Add CORS headers for testing
    res.setHeader('Access-Control-Allow-Credentials', true)
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'OPTIONS,POST')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

    if (req.method === 'OPTIONS') {
        return res.status(200).end()
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' })
    }

    const {
        topic, country, language, tone,
        plan_type = 'free',
        videos_used_today = 0,
        videos_used_total = 0
    } = req.body

    // 1. Server-Side Strictly Enforced Usage Logic (Option A - Client passes State)
    // PAUSED FOR TESTING PHASE
    /*
    if (plan_type === 'free' && videos_used_total >= 5) {
      return res.status(403).json({ error: 'Lifetime usage limit reached for Free Plan.', code: 'LIMIT_REACHED' })
    }
    if (plan_type === 'starter' && videos_used_today >= 5) {
      return res.status(403).json({ error: 'Daily usage limit reached for Starter Plan.', code: 'LIMIT_REACHED' })
    }
    if (plan_type === 'basic' && videos_used_today >= 20) {
      return res.status(403).json({ error: 'Daily usage limit reached for Basic Plan.', code: 'LIMIT_REACHED' })
    }
    */

    // 2. Setup Gemini Credentials
    const GEMINI_API_KEY = process.env.GEMINI_API_KEY || req.body.fallback_api_key
    const GEMINI_MODEL = 'gemini-2.5-flash' // using the newest model

    if (!GEMINI_API_KEY) {
        return res.status(500).json({ error: 'Internal Server Error: Missing API Key Configuration.' })
    }

    // 3. Prompt Builder
    const prompt = `You are a world-class YouTube SEO expert with 10+ years of experience optimizing videos for maximum reach, CTR, and engagement.

Given the following video details, generate highly optimized SEO content:

**Video Topic:** ${topic}
**Target Country:** ${country || 'Global'}
**Language:** ${language || 'English'}
**Tone Style:** ${tone || 'Professional'}

Generate the following in STRICT JSON format:

{
  "title": "main optimized title here",
  "description": "full description here",
  "tags": ["tag1", "tag2", ... up to 20 tags],
  "hashtags": ["#Hashtag1", "#Hashtag2", ... up to 10 hashtags],
  "alternativeTitles": ["alt title 1", "alt title 2", ... exactly 5],
  "keywordIdeas": ["keyword 1", ... exactly 10],
  "thumbnailTextIdeas": ["TEXT 1", ... exactly 5, max 4 words each, ALL CAPS]
}

RULES:
- Title: High CTR, use power words, 50-65 chars, include emotional triggers
- Description: 1500-2000 chars, start with emoji hook, include timestamps, CTA, keywords
- Tags: Mix short-tail and long-tail, lowercase, 1-4 words each, include country-specific terms
- Hashtags: TitleCase format #LikeThis, include trending ones
- Alternative Titles: 5 unique titles with varied styles
- Keyword Ideas: 10 highly searchable phrases
- Thumbnail Text: MAX 4 words each, ALL CAPS
- All content must be in ${language || 'English'}
- Optimize for ${country || 'Global'} audience
- Use ${tone || 'Professional'} tone

IMPORTANT: Return ONLY valid JSON.`;

    try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

        // Polyfill using node-fetch equivalent standard in modern node.js environment 
        // Vercel node runtimes >= 18 have native Fetch.
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: { temperature: 0.9, topP: 0.95, topK: 40, maxOutputTokens: 4096, responseMimeType: 'application/json' }
            })
        })

        if (!response.ok) {
            if (response.status === 429) {
                return res.status(429).json({ error: 'Google API Rate Limit Reached. Please wait an hour and try again.' })
            }
            const err = await response.json().catch(() => ({}))
            return res.status(response.status).json({ error: err.error?.message || 'Upstream API Error' })
        }

        const data = await response.json()
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;

        if (!text) throw new Error('No content received.')

        let cleaned = text.trim();
        if (cleaned.startsWith('```')) cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();

        const parsed = JSON.parse(cleaned)
        res.status(200).json(parsed)

    } catch (error) {
        console.error('API Error:', error)
        res.status(500).json({ error: 'Failed to generate SEO content.' })
    }
}
