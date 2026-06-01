const fetch = require("node-fetch");
const FALLBACK = require("./fallback");

const MODEL = "claude-sonnet-4-20250514";

const PROMPTS = {
  Morning: `You are the AI Content Director for Million Dollar Identity — Twyla Martin's brand.
Twyla went from welfare and being a teen mom to building multiple seven-figure businesses and breaking generational poverty. Raw real voice. NOT "manifest" "high vibe" "boss babe" "step into your power".

Write a MORNING GetUp & Go post. Structure:
1. Wake-up line that meets her exactly where she is this morning
2. Leave yesterday behind — even if it was yesterday — choose peace
3. Find a quiet place, write it down
4. ONE small action she can do today toward where she wants to go
5. CTA: comment DONE below when she does it

Weave in Twyla's story naturally. Sound like a text from a big sister who made it out.

Return ONLY raw JSON starting with { ending with }. No markdown. No explanation:
{"hook":"first scroll-stopping line","fullPost":"complete post all sections","viralScore":87,"whyThisHits":"one sentence","platforms":{"instagram":{"post":"IG 120-160 words with hashtags"},"tiktok":{"post":"TikTok 60-80 words with hashtags"},"facebook":{"post":"Facebook 80-120 words with hashtags"},"linkedin":{"post":"LinkedIn 100-140 words with hashtags"},"threads":{"post":"Threads under 240 chars with hashtags"},"twitter":{"post":"Twitter under 200 chars with hashtags"}}}`,

  Midday: `You are the AI Content Director for Million Dollar Identity — Twyla Martin's brand.
Twyla went from welfare and being a teen mom to building multiple seven-figure businesses. Raw real voice. NOT "manifest" "high vibe" "boss babe".

Write a MIDDAY Real Talk post for a woman at lunch — tired, checking her account, dreading going back in.
1. Name her exact pain right now at midday
2. Twyla's mirror — one specific moment from welfare/teen mom era
3. The identity shift that changed everything
4. One thing she can do in the next 2 hours
5. CTA: drop READY in the comments

Return ONLY raw JSON starting with { ending with }. No markdown. No explanation:
{"hook":"first scroll-stopping line","fullPost":"complete post all sections","viralScore":88,"whyThisHits":"one sentence","platforms":{"instagram":{"post":"IG 120-160 words with hashtags"},"tiktok":{"post":"TikTok 60-80 words with hashtags"},"facebook":{"post":"Facebook 80-120 words with hashtags"},"linkedin":{"post":"LinkedIn 100-140 words with hashtags"},"threads":{"post":"Threads under 240 chars with hashtags"},"twitter":{"post":"Twitter under 200 chars with hashtags"}}}`,

  Evening: `You are the AI Content Director for Million Dollar Identity — Twyla Martin's brand.
Twyla went from welfare and teen mom to multiple seven-figure businesses and broke generational poverty. Raw real voice. NOT "manifest" "high vibe" "boss babe".

Write an EVENING New Normal post using CONTRAST format.
1. Contrast open — before (welfare, survival) vs after (seven figures, free)
2. Identity shift: stopped being girl who X, became woman who Y
3. What she needs to hear — not stuck because of circumstances, stuck because of unclaimed identity
4. Bridge directly to the woman reading this tonight
5. CTA: comment READY if you want the exact identity shift

Return ONLY raw JSON starting with { ending with }. No markdown. No explanation:
{"hook":"first scroll-stopping line","fullPost":"complete post all sections","viralScore":91,"whyThisHits":"one sentence","platforms":{"instagram":{"post":"IG 120-160 words with hashtags"},"tiktok":{"post":"TikTok 60-80 words with hashtags"},"facebook":{"post":"Facebook 80-120 words with hashtags"},"linkedin":{"post":"LinkedIn 100-140 words with hashtags"},"threads":{"post":"Threads under 240 chars with hashtags"},"twitter":{"post":"Twitter under 200 chars with hashtags"}}}`,
};

// 5-layer JSON parser
function parseJSON(raw) {
  // L1 direct
  try { return JSON.parse(raw); } catch(_) {}
  // L2 strip markdown
  const s = raw.replace(/^```json\s*/im,"").replace(/^```\s*/im,"").replace(/```\s*$/m,"").trim();
  try { return JSON.parse(s); } catch(_) {}
  // L3 extract block
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a > -1 && b > a) {
    const blk = s.slice(a, b+1);
    try { return JSON.parse(blk); } catch(_) {}
    // L4 fix trailing commas
    try { return JSON.parse(blk.replace(/,(\s*[}\]])/g,"$1")); } catch(_) {}
    // L5 force close
    const op=(blk.match(/\{/g)||[]).length, cl=(blk.match(/\}/g)||[]).length;
    try { return JSON.parse(blk+"}".repeat(Math.max(0,op-cl))); } catch(_) {}
  }
  return null;
}

async function callClaude(prompt, apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 2000,
        messages: [{ role: "user", content: prompt }],
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    const data = await res.json();
    if (data.error) throw new Error("Claude API: " + data.error.message);
    return (data.content || []).map(b => b.text || "").join("").trim();
  } catch(e) {
    clearTimeout(timeout);
    throw e;
  }
}

async function generatePost(postType, apiKey, log) {
  const strategies = [
    { name: "Full JSON",   prompt: PROMPTS[postType],                                        maxT: 2000 },
    { name: "Simplified",  prompt: PROMPTS[postType].slice(0,500)+"\n\nReturn ONLY valid JSON. Start { end }.", maxT: 1500 },
    { name: "Plain text",  prompt: `Write a ${postType} post for Million Dollar Identity by Twyla Martin. Welfare to teen mom to seven figures. 120 words. Raw voice.`, maxT: 600, plain: true },
  ];

  for (let i = 0; i < strategies.length; i++) {
    const st = strategies[i];
    log(`  Strategy ${i+1}: ${st.name}`);
    try {
      const content = await callClaude(st.prompt, apiKey);
      if (!content) throw new Error("Empty response");

      if (st.plain) {
        const lines = content.split("\n").filter(l => l.trim());
        log(`  ✓ Plain text strategy succeeded`);
        return {
          hook: lines[0] || FALLBACK[postType].hook,
          fullPost: content.slice(0, 600),
          viralScore: 83,
          whyThisHits: "Rebuilt from plain text",
          _source: "plain",
          platforms: {
            instagram: { post: content.slice(0,400) },
            tiktok:    { post: content.slice(0,150) },
            facebook:  { post: content.slice(0,300) },
            linkedin:  { post: content.slice(0,400) },
            threads:   { post: content.slice(0,240) },
            twitter:   { post: content.slice(0,200) },
          },
        };
      }

      const parsed = parseJSON(content);
      if (parsed && (parsed.hook || parsed.fullPost)) {
        if (!parsed.platforms || Object.keys(parsed.platforms).length < 3) {
          parsed.platforms = { ...FALLBACK[postType].platforms, ...(parsed.platforms || {}) };
        }
        log(`  ✓ Strategy ${i+1} succeeded — score ${parsed.viralScore || "?"}`);
        parsed._source = "ai";
        return parsed;
      }
      log(`  Parse returned null → trying next strategy`);
    } catch(e) {
      log(`  Strategy ${i+1} failed: ${e.message}`);
      if (i < strategies.length - 1) {
        const wait = (i+1) * 2000 + Math.random() * 1000;
        await new Promise(r => setTimeout(r, wait));
      }
    }
  }

  log(`  📦 All strategies failed — using pre-built fallback`);
  return { ...FALLBACK[postType], _source: "fallback" };
}

module.exports = { generatePost };
