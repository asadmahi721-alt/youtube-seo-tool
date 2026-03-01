/* ===== TubePilot AI — Gemini AI SEO Engine ===== */
(() => {
  'use strict';

  // ───── DOM References ─────
  const $ = (sel) => document.querySelector(sel);
  const apiKeyInput = $('#apiKey');
  const topicInput = $('#videoTopic');
  const categorySel = $('#videoCategory');
  const generateBtn = $('#generateBtn');
  const skeleton = $('#skeleton');
  const results = $('#results');
  const themeToggle = $('#themeToggle');
  const toast = $('#toast');
  const toastMsg = $('#toastMsg');

  // ───── API Key Persistence ─────
  const STORAGE_KEY = 'yt-seo-api-key';
  const savedKey = localStorage.getItem(STORAGE_KEY);
  if (savedKey) apiKeyInput.value = savedKey;

  apiKeyInput.addEventListener('change', () => {
    const key = apiKeyInput.value.trim();
    if (key) {
      localStorage.setItem(STORAGE_KEY, key);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  });

  // ═══════════════════════════════════════════════════════
  //  GEMINI API INTEGRATION
  // ═══════════════════════════════════════════════════════

  const GEMINI_MODEL = 'gemini-2.0-flash';

  function buildPrompt(topic, category, country, tone) {
    return `You are a world-class YouTube SEO expert with 10+ years of experience optimizing videos for maximum reach, CTR, and engagement.

Given the following video details, generate highly optimized SEO content:

**Video Topic:** ${topic}
**Video Category:** ${category}
**Target Country:** ${country || 'Global'}
**Tone Style:** ${tone || 'Professional'}

Generate the following in STRICT JSON format (no markdown, no code blocks, just raw JSON):

{
  "titles": [
    "title1",
    "title2",
    "title3",
    "title4",
    "title5"
  ],
  "description": "full description here",
  "tags": ["tag1", "tag2", ... up to 30 tags],
  "hashtags": ["#Hashtag1", "#Hashtag2", ... up to 10 hashtags],
  "keywordIdeas": ["keyword phrase 1", ... exactly 10 searchable keyword phrases],
  "thumbnailTextIdeas": ["TEXT 1", ... exactly 5 short high-CTR thumbnail text options, max 4 words each]
}

RULES FOR EACH SECTION:

**TITLES (exactly 5):**
- Each title MUST be unique in structure and emotional angle
- Use power words: "Ultimate", "Shocking", "Secret", "Proven", "Insane"
- Include numbers where relevant (e.g., "Top 7", "5 Steps")
- Add emotional triggers: curiosity gaps, urgency, FOMO
- Include the year 2026 in at least 2 titles
- Keep between 50-65 characters for optimal CTR
- Make each title sound like it would get clicked immediately
- VARY the styles: one how-to, one listicle, one emotional/shock, one authority/complete guide, one curiosity-driven
- Optimize specifically for ${country || 'Global'} audience
- Use a ${tone || 'Professional'} tone consistently

**DESCRIPTION (exactly 1, 1500-2000 characters):**
- Start with a compelling hook using an emoji (🚀, 🔥, 💡, etc.)
- Naturally weave in the topic keyword 4-5 times
- Include a "What You'll Learn" or "In This Video" section with bullet points using ✅ emoji
- Add realistic timestamps/chapters section (0:00 format)
- Include a strong CTA (like, subscribe, comment, bell icon)
- End with relevant search keywords and 3-4 hashtags
- Use ${tone || 'Professional'} but engaging tone
- Include a business/contact email placeholder
- Optimize for ${country || 'Global'} audience search behavior

**TAGS (25-30 tags):**
- Mix of short-tail and long-tail keywords
- Include the exact topic as first tag
- Add variations: "topic tutorial", "topic guide", "topic 2026", "how to topic", "best topic"
- Include category-specific tags
- Add trending/seasonal tags
- Include ${country || 'Global'}-specific search terms
- NO duplicate or near-duplicate tags
- Each tag should be lowercase, 1-4 words

**HASHTAGS (exactly 10):**
- Use TitleCase format: #LikeThis
- Include topic-specific hashtags
- Add 2-3 trending/viral hashtags (#Viral, #Trending, #YouTube)
- Include category hashtag
- Make them concise and searchable
- NO spaces within hashtags

**KEYWORD IDEAS (exactly 10):**
- Provide 10 highly searchable keyword phrases related to the topic
- Mix of high volume, medium competition, and long-tail keywords
- Each phrase should be something people actually search on YouTube
- Optimize for ${country || 'Global'} search trends
- Include variations like questions, how-tos, and comparison phrases

**THUMBNAIL TEXT IDEAS (exactly 5):**
- Each must be MAX 4 words
- Use ALL CAPS for impact
- Should create curiosity or urgency
- Use power words and emotional triggers
- Must be readable at small thumbnail size
- Prioritize CTR psychology

IMPORTANT: Return ONLY valid JSON. No explanations, no markdown formatting, no code fences. Just the JSON object.`;
  }

  async function callGeminiAPI(apiKey, topic, category) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

    const body = {
      contents: [{
        parts: [{
          text: buildPrompt(topic, category)
        }]
      }],
      generationConfig: {
        temperature: 0.9,
        topP: 0.95,
        topK: 40,
        maxOutputTokens: 4096,
        responseMimeType: "application/json"
      }
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const message = errorData?.error?.message || `API Error: ${response.status}`;

      if (response.status === 400) {
        throw new Error('Invalid API key or bad request. Please check your Gemini API key.');
      } else if (response.status === 403) {
        throw new Error('API key doesn\'t have permission. Enable the Gemini API in Google AI Studio.');
      } else if (response.status === 429) {
        throw new Error('Rate limit exceeded. Please wait a moment and try again.');
      } else if (response.status === 500 || response.status === 503) {
        throw new Error('Gemini API is temporarily unavailable. Please try again in a few seconds.');
      } else {
        throw new Error(message);
      }
    }

    const data = await response.json();

    // Extract text from Gemini response
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('No content received from Gemini. The model may have filtered the response.');
    }

    // Parse JSON from response (handle potential markdown code fences)
    let cleaned = text.trim();
    if (cleaned.startsWith('```')) {
      cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    }

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch (e) {
      throw new Error('Failed to parse AI response. Please try generating again.');
    }

    // Validate structure
    if (!parsed.titles || !parsed.description || !parsed.tags || !parsed.hashtags) {
      throw new Error('AI returned incomplete data. Please try generating again.');
    }

    // Ensure correct counts
    return {
      titles: Array.isArray(parsed.titles) ? parsed.titles.slice(0, 5) : [],
      description: typeof parsed.description === 'string' ? parsed.description : '',
      tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 30) : [],
      hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.slice(0, 10) : [],
      keywordIdeas: Array.isArray(parsed.keywordIdeas) ? parsed.keywordIdeas.slice(0, 10) : [],
      thumbnailTextIdeas: Array.isArray(parsed.thumbnailTextIdeas) ? parsed.thumbnailTextIdeas.slice(0, 5) : [],
    };
  }

  // ═══════════════════════════════════════════════════════
  //  RENDER RESULTS
  // ═══════════════════════════════════════════════════════

  function renderResults({ titles, description, tags, hashtags, keywordIdeas, thumbnailTextIdeas }) {
    // Titles — numbered list
    const titleContainer = $('#titleOutput');
    titleContainer.innerHTML = '';
    titles.forEach((title, i) => {
      const item = document.createElement('div');
      item.className = 'title-item';
      item.innerHTML = `<span class="title-number">${i + 1}</span><span class="title-text">${escapeHtml(title)}</span>`;
      titleContainer.appendChild(item);
    });

    // Description
    $('#descOutput').textContent = description;

    // Tags — pill chips
    const tagsContainer = $('#tagsOutput');
    tagsContainer.innerHTML = '';
    tags.forEach(tag => {
      const chip = document.createElement('span');
      chip.className = 'tag-chip';
      chip.textContent = tag;
      tagsContainer.appendChild(chip);
    });

    // Hashtags — pill chips
    const hashContainer = $('#hashtagsOutput');
    hashContainer.innerHTML = '';
    hashtags.forEach(h => {
      const chip = document.createElement('span');
      chip.className = 'hashtag-chip';
      chip.textContent = h;
      hashContainer.appendChild(chip);
    });

    // Keyword Ideas — numbered list
    const kwContainer = $('#keywordsOutput');
    if (kwContainer) {
      kwContainer.innerHTML = '';
      (keywordIdeas || []).forEach((kw, i) => {
        const item = document.createElement('div');
        item.className = 'title-item';
        item.innerHTML = `<span class="title-number" style="background:linear-gradient(135deg,#38bdf8,#0ea5e9)">${i + 1}</span><span class="title-text">${escapeHtml(kw)}</span>`;
        kwContainer.appendChild(item);
      });
    }

    // Thumbnail Text Ideas — pill chips
    const thumbContainer = $('#thumbtextOutput');
    if (thumbContainer) {
      thumbContainer.innerHTML = '';
      (thumbnailTextIdeas || []).forEach(t => {
        const chip = document.createElement('span');
        chip.className = 'hashtag-chip';
        chip.style.cssText = 'background:rgba(251,191,36,.1);border-color:rgba(251,191,36,.25);color:#fbbf24;font-weight:700;font-size:14px;letter-spacing:.5px';
        chip.textContent = t;
        thumbContainer.appendChild(chip);
      });
    }
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ═══════════════════════════════════════════════════════
  //  UI STATE MANAGEMENT
  // ═══════════════════════════════════════════════════════

  function setLoading(isLoading) {
    if (isLoading) {
      results.classList.add('hidden');
      skeleton.classList.remove('hidden');
      generateBtn.disabled = true;
      generateBtn.classList.add('loading');
      generateBtn.querySelector('.btn-label').textContent = 'Generating with AI…';
    } else {
      skeleton.classList.add('hidden');
      generateBtn.disabled = false;
      generateBtn.classList.remove('loading');
      generateBtn.querySelector('.btn-label').textContent = 'Generate SEO Content';
    }
  }

  function showError(msg) {
    showToast(msg, 'error');
  }

  // ═══════════════════════════════════════════════════════
  //  EVENT HANDLERS
  // ═══════════════════════════════════════════════════════

  // Generate
  generateBtn.addEventListener('click', async () => {
    const apiKey = apiKeyInput.value.trim();
    const topic = topicInput.value.trim();
    const category = categorySel.value;

    // Validation
    if (!apiKey) {
      apiKeyInput.classList.add('shake');
      apiKeyInput.focus();
      setTimeout(() => apiKeyInput.classList.remove('shake'), 500);
      showError('Please enter your Gemini API key');
      return;
    }
    if (!topic) {
      topicInput.classList.add('shake');
      topicInput.focus();
      setTimeout(() => topicInput.classList.remove('shake'), 500);
      showError('Please enter a video topic');
      return;
    }
    if (!category) {
      categorySel.classList.add('shake');
      setTimeout(() => categorySel.classList.remove('shake'), 500);
      showError('Please select a video category');
      return;
    }

    // Save API key
    localStorage.setItem(STORAGE_KEY, apiKey);

    setLoading(true);

    try {
      const data = await callGeminiAPI(apiKey, topic, category);
      renderResults(data);
      results.classList.remove('hidden');
      results.scrollIntoView({ behavior: 'smooth', block: 'start' });
      showToast('SEO content generated successfully!', 'success');
    } catch (err) {
      console.error('Gemini API Error:', err);
      showError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  });

  // Copy Buttons
  document.querySelectorAll('.btn-copy').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const el = document.getElementById(targetId);
      if (!el) return;

      let textToCopy;
      if (el.classList.contains('tags-grid')) {
        textToCopy = [...el.querySelectorAll('.tag-chip')].map(c => c.textContent).join(', ');
      } else if (el.classList.contains('hashtags-grid')) {
        textToCopy = [...el.querySelectorAll('.hashtag-chip')].map(c => c.textContent).join(' ');
      } else if (el.classList.contains('titles-list')) {
        textToCopy = [...el.querySelectorAll('.title-text')].map((t, i) => `${i + 1}. ${t.textContent}`).join('\n');
      } else {
        textToCopy = el.textContent;
      }

      navigator.clipboard.writeText(textToCopy).then(() => {
        btn.classList.add('copied');
        btn.querySelector('span').textContent = 'Copied!';
        showToast('Copied to clipboard!', 'success');
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.querySelector('span').textContent = 'Copy';
        }, 2000);
      }).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = textToCopy;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        btn.classList.add('copied');
        btn.querySelector('span').textContent = 'Copied!';
        showToast('Copied to clipboard!', 'success');
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.querySelector('span').textContent = 'Copy';
        }, 2000);
      });
    });
  });

  // Toast
  let toastTimer;
  function showToast(msg, type = 'success') {
    toastMsg.textContent = msg;
    toast.classList.remove('hidden', 'toast-error', 'toast-success');
    toast.classList.add(type === 'error' ? 'toast-error' : 'toast-success');
    requestAnimationFrame(() => toast.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.classList.add('hidden'), 350);
    }, type === 'error' ? 4000 : 2500);
  }

  // Theme Toggle
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('yt-seo-theme', theme);
  }
  themeToggle.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });
  const savedTheme = localStorage.getItem('yt-seo-theme');
  if (savedTheme) applyTheme(savedTheme);

  // Enter Key
  topicInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') generateBtn.click();
  });

})();
