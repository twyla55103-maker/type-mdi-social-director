require("dotenv").config();
const express = require("express");
const { startScheduler, runPost } = require("./scheduler");

const app = express();
app.use(express.json());

// History log — last 200 entries visible in dashboard
const historyLog = [];

// Environment
const ENV = {
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || "",
  METRICOOL_API_KEY: process.env.METRICOOL_API_KEY || "",
  GOOGLE_DRIVE_KEY:  process.env.GOOGLE_DRIVE_KEY  || "",
  TIMEZONE:          process.env.TIMEZONE           || "America/Chicago",
  PORT:              process.env.PORT               || 3000,
};

// ─── ROUTES ──────────────────────────────────────────────────────────────────

// Health check — Railway uses this to confirm server is alive
app.get("/", (req, res) => {
  res.json({
    status: "running",
    name: "Million Dollar Identity — AI Social Director",
    version: "1.0.0",
    timezone: ENV.TIMEZONE,
    schedule: "7:00 AM · 12:30 PM · 6:00 PM",
    keys: {
      claude:    ENV.ANTHROPIC_API_KEY ? "✓ set" : "✗ missing",
      metricool: ENV.METRICOOL_API_KEY ? "✓ set" : "✗ missing",
      drive:     ENV.GOOGLE_DRIVE_KEY  ? "✓ set" : "✗ missing (optional)",
    },
    lastEntry: historyLog[historyLog.length - 1] || null,
    uptime: Math.floor(process.uptime()) + "s",
  });
});

// Dashboard — see all recent activity
app.get("/log", (req, res) => {
  res.json({
    entries: historyLog.slice(-50).reverse(),
    total: historyLog.length,
  });
});

// Manual fire — POST /fire?slot=Morning
app.post("/fire", async (req, res) => {
  const slot = req.query.slot || req.body.slot || "Morning";
  const postTypes = { Morning: "Morning", Midday: "Midday", Evening: "Evening" };
  const postType = postTypes[slot];
  if (!postType) return res.status(400).json({ error: "slot must be Morning, Midday, or Evening" });

  console.log(`[${new Date().toISOString()}] Manual fire: ${slot}`);
  res.json({ status: "firing", slot, message: "Post generation started — check /log for progress" });

  // Fire async so response returns immediately
  runPost(slot, postType, ENV, historyLog).catch(e => {
    console.error("Manual fire error:", e.message);
  });
});

// Status of today's posts
app.get("/today", (req, res) => {
  const today = new Date().toDateString();
  const todayEntries = historyLog.filter(e => new Date(e.time).toDateString() === today);
  const slots = { Morning: null, Midday: null, Evening: null };
  ["Morning","Midday","Evening"].forEach(slot => {
    const entry = todayEntries.find(e => e.slot === slot && e.msg.includes("Complete"));
    slots[slot] = entry ? "✓ Published" : "Pending";
  });
  res.json({ date: today, slots, recentLog: todayEntries.slice(-20) });
});

// ─── START ────────────────────────────────────────────────────────────────────
const PORT = ENV.PORT;
app.listen(PORT, () => {
  console.log(`\n╔═══════════════════════════════════════════╗`);
  console.log(`║  Million Dollar Identity™ — Server v1.0  ║`);
  console.log(`╚═══════════════════════════════════════════╝`);
  console.log(`  Port:     ${PORT}`);
  console.log(`  Timezone: ${ENV.TIMEZONE}`);
  console.log(`  Claude:   ${ENV.ANTHROPIC_API_KEY ? "✓ connected" : "✗ MISSING"}`);
  console.log(`  Metricool:${ENV.METRICOOL_API_KEY ? " ✓ connected" : " ✗ MISSING"}`);
  console.log(`  Drive:    ${ENV.GOOGLE_DRIVE_KEY  ? "✓ connected" : "✗ not set (optional)"}`);
  console.log(`  Schedule: 7:00 AM · 12:30 PM · 6:00 PM\n`);

  if (!ENV.ANTHROPIC_API_KEY) {
    console.error("  ⛔ ANTHROPIC_API_KEY is required — add it to Railway environment variables");
    process.exit(1);
  }

  startScheduler(ENV, historyLog);
  console.log(`  ✓ Autopilot running 24/7\n`);
});
