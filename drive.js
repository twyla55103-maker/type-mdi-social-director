const { google } = require("googleapis");

const FOLDER_NAME = "photos for auto posting";

let photoCache = [];
let photoIndex = 0;
let lastFetch = 0;
const CACHE_TTL = 3600000; // 1 hour

async function getGoogleDriveClient(serviceAccountJson) {
  if (!serviceAccountJson) return null;
  try {
    const creds = typeof serviceAccountJson === "string"
      ? JSON.parse(serviceAccountJson)
      : serviceAccountJson;
    const auth = new google.auth.GoogleAuth({
      credentials: creds,
      scopes: ["https://www.googleapis.com/auth/drive.readonly"],
    });
    return google.drive({ version: "v3", auth });
  } catch(e) {
    console.error("Drive auth failed:", e.message);
    return null;
  }
}

async function fetchPhotosFromDrive(serviceAccountJson, log) {
  const drive = await getGoogleDriveClient(serviceAccountJson);
  if (!drive) { log("  ⚠️  No Google Drive credentials — text-only posts"); return []; }

  // Check cache
  if (photoCache.length > 0 && Date.now() - lastFetch < CACHE_TTL) {
    log(`  📸 Using cached ${photoCache.length} photos`);
    return photoCache;
  }

  try {
    log(`  📸 Fetching photos from Drive folder "${FOLDER_NAME}"...`);

    // Find folder
    const folderRes = await drive.files.list({
      q: `name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`,
      fields: "files(id,name)",
    });
    const folder = folderRes.data.files?.[0];
    if (!folder) { log(`  ⚠️  Folder "${FOLDER_NAME}" not found in Drive`); return []; }

    // List images in folder
    const photosRes = await drive.files.list({
      q: `'${folder.id}' in parents and mimeType contains 'image/' and trashed=false`,
      fields: "files(id,name,mimeType)",
      orderBy: "createdTime desc",
      pageSize: 20,
    });
    const files = photosRes.data.files || [];
    if (!files.length) { log(`  ⚠️  No photos in folder`); return []; }

    // Download each photo as buffer
    const photos = [];
    for (const file of files.slice(0, 10)) { // max 10
      try {
        const response = await drive.files.get(
          { fileId: file.id, alt: "media" },
          { responseType: "arraybuffer" }
        );
        photos.push({
          name: file.name,
          buffer: Buffer.from(response.data),
          mimeType: file.mimeType,
        });
      } catch(e) {
        log(`  ⚠️  Could not download ${file.name}: ${e.message}`);
      }
    }

    photoCache = photos;
    lastFetch = Date.now();
    log(`  ✓ Loaded ${photos.length} photos from Drive`);
    return photos;
  } catch(e) {
    log(`  ✗ Drive fetch error: ${e.message}`);
    return [];
  }
}

function getNextPhoto(photos) {
  if (!photos || photos.length === 0) return null;
  const photo = photos[photoIndex % photos.length];
  photoIndex++;
  return photo;
}

module.exports = { fetchPhotosFromDrive, getNextPhoto };
