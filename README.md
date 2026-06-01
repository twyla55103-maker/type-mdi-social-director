# Million Dollar Identity™ — AI Social Media Director Server

Runs 24/7 in the cloud. Posts automatically at 7AM · 12:30PM · 6PM. Never disconnects.

---

## WHAT IT DOES

- Generates posts in Twyla's voice using Claude AI
- Publishes automatically to all platforms via Metricool
- Pulls photos from your Google Drive folder "photos for auto posting"
- Falls back to pre-built brand posts if Claude API is unavailable
- Logs everything — view at /log endpoint

---

## DEPLOY IN 5 MINUTES (Railway)

### Step 1 — GitHub
1. Create a free account at github.com
2. Create a new repository called `mdi-social-director`
3. Upload all these files to it

### Step 2 — Railway
1. Go to railway.app → sign up free (no credit card needed to start)
2. Click **New Project** → **Deploy from GitHub repo**
3. Select your `mdi-social-director` repo
4. Railway auto-detects Node.js and starts building

### Step 3 — Add Environment Variables
In Railway → your project → **Variables** tab, add:

```
ANTHROPIC_API_KEY     = sk-ant-your-key-here
METRICOOL_API_KEY     = your-metricool-token
TIMEZONE              = America/Chicago
```

Optional (for Google Drive photos):
```
GOOGLE_DRIVE_KEY      = paste your service account JSON here as one line
```

### Step 4 — Done
Railway gives you a URL like `https://mdi-social-director.up.railway.app`

Visit it to confirm: `{"status":"running",...}`

---

## YOUR API KEYS

### Anthropic (Claude)
1. Go to console.anthropic.com
2. API Keys → Create Key
3. Copy — starts with `sk-ant-`

### Metricool
1. Login to Metricool
2. Settings → API → Generate Token
3. Copy the token

### Google Drive (optional — for photo auto-pull)
1. Go to console.cloud.google.com
2. Create a project → Enable Google Drive API
3. Create Service Account → Download JSON key
4. Share your "photos for auto posting" folder with the service account email
5. Paste the entire JSON as one line in GOOGLE_DRIVE_KEY

---

## MANUAL FIRE (test without waiting for schedule)

```
POST https://your-app.up.railway.app/fire?slot=Morning
POST https://your-app.up.railway.app/fire?slot=Midday
POST https://your-app.up.railway.app/fire?slot=Evening
```

## VIEW LOGS

```
GET https://your-app.up.railway.app/log
GET https://your-app.up.railway.app/today
```

---

## SCHEDULE

All times in your TIMEZONE setting:

| Time     | Post Type | Content |
|----------|-----------|---------|
| 7:00 AM  | Morning   | GetUp & Go — daily tips, leave the past, one action |
| 12:30 PM | Midday    | Real Talk — identity upgrade, Twyla's story |
| 6:00 PM  | Evening   | New Normal — welfare to 7-figures, mass engagement |

---

## COST

- Railway: Free tier → $5/month after free credits
- Anthropic: ~$0.01 per post (3 posts/day = ~$1/month)
- Total: roughly $6-7/month for fully autonomous posting
