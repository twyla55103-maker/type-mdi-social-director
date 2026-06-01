const fetch = require("node-fetch");
const FormData = require("form-data");

const PLATFORMS = ["instagram","facebook","twitter","linkedin","tiktok","threads"];

async function publishToMetricool(post, postType, metricoolKey, photoBuffer, log) {
  if (!metricoolKey) { log("  ⚠️  No Metricool key — skipping publish"); return {}; }

  log(`  Publishing to Metricool...`);
  const results = {};

  for (const platformId of PLATFORMS) {
    const platformPost = post.platforms?.[platformId];
    if (!platformPost?.post && typeof platformPost !== "string") {
      const text = typeof platformPost === "string" ? platformPost : platformPost?.post;
      if (!text) { results[platformId] = { ok: false, error: "No content" }; continue; }
    }

    const content = typeof platformPost === "string"
      ? platformPost
      : platformPost?.post || "";

    if (!content) { results[platformId] = { ok: false, error: "Empty content" }; continue; }

    try {
      let body, headers;

      if (photoBuffer && ["instagram","facebook","twitter"].includes(platformId)) {
        // With photo
        const form = new FormData();
        form.append("text", content);
        form.append("networks", platformId);
        form.append("publicationDate", new Date().toISOString());
        form.append("media", photoBuffer, { filename: "post.jpg", contentType: "image/jpeg" });
        body = form;
        headers = { "Authorization": "Bearer " + metricoolKey, ...form.getHeaders() };
      } else {
        // Text only
        body = JSON.stringify({
          text: content,
          networks: [platformId],
          publicationDate: new Date().toISOString(),
        });
        headers = { "Content-Type": "application/json", "Authorization": "Bearer " + metricoolKey };
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);

      const res = await fetch("https://app.metricool.com/api/v2/publications", {
        method: "POST",
        headers,
        body,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const text2 = await res.text();
      let data;
      try { data = JSON.parse(text2); } catch(_) { data = { raw: text2 }; }

      if (res.ok) {
        log(`  ✓ ${platformId} published`);
        results[platformId] = { ok: true, postId: data.id || data.publicationId };
      } else {
        log(`  ✗ ${platformId}: HTTP ${res.status} — ${(data.message || text2).slice(0,60)}`);
        results[platformId] = { ok: false, error: `HTTP ${res.status}: ${data.message || text2.slice(0,60)}` };
      }

    } catch(e) {
      log(`  ✗ ${platformId}: ${e.message}`);
      results[platformId] = { ok: false, error: e.message };
    }

    // Small gap between platform calls
    await new Promise(r => setTimeout(r, 500));
  }

  const passed = Object.values(results).filter(r => r.ok).length;
  const failed = Object.values(results).filter(r => !r.ok).length;
  log(`  Metricool done: ${passed} published · ${failed} failed`);
  return results;
}

module.exports = { publishToMetricool };
