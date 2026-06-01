const cron = require("node-cron");
const { generatePost } = require("./generator");
const { publishToMetricool } = require("./publisher");
const { fetchPhotosFromDrive, getNextPhoto } = require("./drive");

// Track what fired today to prevent duplicates
const firedToday = new Set();
let currentDay = new Date().toDateString();

function resetDailyTracking() {
  const today = new Date().toDateString();
  if (today !== currentDay) {
    firedToday.clear();
    currentDay = today;
    console.log(`[${new Date().toISOString()}] New day — schedule reset`);
  }
}

const EVENING_CYCLES = ["CONTRAST","TRUTH_BOMB","CONFESSION","WAKE_UP_CALL","STORY_OPEN","IDENTITY_CHALLENGE"];
let eveningCycleIndex = 0;

async function runPost(slot, postType, env, historyLog) {
  resetDailyTracking();

  const slotKey = `${new Date().toDateString()}_${slot}`;
  if (firedToday.has(slotKey)) {
    console.log(`[${new Date().toISOString()}] ${slot} already fired today — skipping`);
    return;
  }
  firedToday.add(slotKey);

  const log = (msg) => {
    const entry = `[${new Date().toISOString()}] [${slot}] ${msg}`;
    console.log(entry);
    historyLog.push({ time: new Date().toISOString(), slot, msg });
    if (historyLog.length > 200) historyLog.shift();
  };

  log(`⚡ Firing ${postType} post`);

  try {
    // 1. Generate post
    const post = await generatePost(postType, env.ANTHROPIC_API_KEY, log);
    log(`✓ Generated [${post._source}] score=${post.viralScore || "?"}`);

    // 2. Get photo for morning posts
    let photo = null;
    if (postType === "Morning" && env.GOOGLE_DRIVE_KEY) {
      const photos = await fetchPhotosFromDrive(env.GOOGLE_DRIVE_KEY, log);
      photo = getNextPhoto(photos);
      if (photo) log(`📸 Using photo: ${photo.name}`);
    }

    // 3. Publish to Metricool
    const publishResults = await publishToMetricool(
      post, postType, env.METRICOOL_API_KEY,
      photo?.buffer || null, log
    );

    const passed = Object.values(publishResults).filter(r => r.ok).length;
    const failed = Object.values(publishResults).filter(r => !r.ok).length;
    log(`✓ Complete — ${passed} published · ${failed} failed`);

    return { post, publishResults, slot, postType, time: new Date().toISOString() };
  } catch(e) {
    log(`⛔ Unexpected error: ${e.message}`);
    return null;
  }
}

function startScheduler(env, historyLog) {
  const tz = env.TIMEZONE || "America/Chicago";
  console.log(`[${new Date().toISOString()}] Starting scheduler — timezone: ${tz}`);

  // 7:00 AM — Morning GetUp & Go
  cron.schedule("0 7 * * *", () => {
    runPost("Morning", "Morning", env, historyLog);
  }, { timezone: tz });

  // 12:30 PM — Midday Real Talk
  cron.schedule("30 12 * * *", () => {
    runPost("Midday", "Midday", env, historyLog);
  }, { timezone: tz });

  // 6:00 PM — Evening New Normal
  cron.schedule("0 18 * * *", () => {
    runPost("Evening", "Evening", env, historyLog);
  }, { timezone: tz });

  // Midnight reset log
  cron.schedule("0 0 * * *", () => {
    resetDailyTracking();
    console.log(`[${new Date().toISOString()}] Midnight — day reset complete`);
  }, { timezone: tz });

  console.log(`[${new Date().toISOString()}] ✓ Scheduled: 7:00 AM · 12:30 PM · 6:00 PM (${tz})`);
}

module.exports = { startScheduler, runPost };
