const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const admin = require("firebase-admin");

const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || "da4tktbus";
const CLOUDINARY_UPLOAD_PRESET =
  process.env.CLOUDINARY_UPLOAD_PRESET || "diu_profile";

const TIME_SLOTS = [
  { startHour: 9, startMin: 30, durationHours: 3 },
  { startHour: 10, startMin: 0, durationHours: 2.5 },
  { startHour: 11, startMin: 0, durationHours: 2 },
  { startHour: 14, startMin: 0, durationHours: 2.5 },
  { startHour: 15, startMin: 0, durationHours: 2 },
  { startHour: 16, startMin: 0, durationHours: 2 },
];

function decodeEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;/g, "-")
    .replace(/&mdash;/g, "—")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function stripHtml(html) {
  return decodeEntities(
    String(html || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>/gi, "\n\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function uploadImageToCloudinary(sourceUrl, slug) {
  if (!sourceUrl) return "";
  try {
    const safeUrl = encodeURI(decodeURI(sourceUrl));
    const imgRes = await fetch(safeUrl);
    if (!imgRes.ok) throw new Error(`HTTP ${imgRes.status}`);
    const contentType = imgRes.headers.get("content-type") || "image/jpeg";
    const buffer = await imgRes.arrayBuffer();
    const ext = safeUrl.split(".").pop()?.split("?")[0] || "jpg";

    const formData = new FormData();
    formData.append(
      "file",
      new Blob([buffer], { type: contentType }),
      `${slug}.${ext}`
    );
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

    const uploadRes = await fetch(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      { method: "POST", body: formData }
    );
    const data = await uploadRes.json();
    if (!uploadRes.ok || !data.secure_url) {
      throw new Error(data?.error?.message || "Cloudinary upload failed");
    }
    return data.secure_url;
  } catch (err) {
    console.warn(`Image upload fallback for ${slug}:`, err.message);
    return encodeURI(decodeURI(sourceUrl));
  }
}

async function fetchDiuMainEvents() {
  const listRes = await fetch(
    "https://webbackend.daffodilvarsity.edu.bd/api/v1/public/academic/events?limit=20&recent=desc"
  );
  if (!listRes.ok) {
    throw new Error(`DIU events API failed: HTTP ${listRes.status}`);
  }
  const listData = await listRes.json();
  const seenTitles = new Set();
  const results = [];

  for (const item of listData.events || []) {
    const cleanTitle = decodeEntities(item.title || "").slice(0, 195);
    if (!cleanTitle || seenTitles.has(cleanTitle.toLowerCase())) continue;
    seenTitles.add(cleanTitle.toLowerCase());

    let detail = item;
    try {
      const detRes = await fetch(
        `https://webbackend.daffodilvarsity.edu.bd/api/v1/public/academic/events/${item.id}?details=true`
      );
      if (detRes.ok) {
        const detData = await detRes.json();
        if (detData?.event) detail = detData.event;
      }
    } catch {
      // fall back to summary item
    }

    const description = stripHtml(detail.content || item.content || "");
    const dept = decodeEntities(detail.department || item.department || "DIU").slice(
      0,
      50
    );
    const venue = decodeEntities(
      detail.location || item.location || "Daffodil Smart City, Birulia, Savar"
    ).slice(0, 195);

    results.push({
      docId: `ext-diu-${item.id}`,
      slug: `diu-event-${item.id}`,
      title: cleanTitle,
      description: (
        description ||
        `${cleanTitle} organized by ${dept || "Daffodil International University"}.`
      ).slice(0, 4900),
      location: venue,
      sourceImageUrl: detail.image || item.image || "",
      clubId: "diu-official-events",
      department: dept,
    });
  }

  return results;
}

async function fetchStudentsHubEvents(clubsByName) {
  const shRes = await fetch("https://studentshub.daffodilvarsity.edu.bd/events");
  if (!shRes.ok) {
    throw new Error(`StudentsHub events failed: HTTP ${shRes.status}`);
  }
  const shHtml = await shRes.text();
  const cards = shHtml.split('<div class="club-card">').slice(1);
  const results = [];

  for (const card of cards) {
    const endIdx = card.indexOf("btn-details-wrapper");
    const snippet = card.slice(0, endIdx + 250);
    const url =
      snippet.match(/href="([^"]*event\/\d+\/home)"/i)?.[1] || "";
    const idMatch = url.match(/event\/(\d+)\/home/i);
    const evId = idMatch ? idMatch[1] : String(results.length + 1);
    const img = snippet.match(/<img[^>]+src="([^"]+)"/i)?.[1] || "";
    const title = decodeEntities(
      snippet
        .match(/<h[2-5][^>]*>([\s\S]*?)<\/h[2-5]>/i)?.[1]
        ?.replace(/<[^>]+>/g, "") || ""
    ).slice(0, 195);
    const venueRaw =
      snippet.match(/fa-map-marker-alt[\s\S]*?<\/i>([\s\S]*?)<\/span>/i)?.[1] ||
      snippet.match(/bi-geo-alt[\s\S]*?<\/i>([\s\S]*?)<\/span>/i)?.[1] ||
      "";
    let venue = decodeEntities(venueRaw);
    if (!venue || venue.toLowerCase().includes("config")) {
      venue = "DIU Smart City Campus, Savar";
    }

    let description = "";
    if (url) {
      try {
        const detHtml = await (await fetch(url)).text();
        const aboutMatch = detHtml.match(
          /About\s+The\s+Event[\s\S]*?<p[^>]*>([\s\S]*?)<\/p>/i
        );
        if (aboutMatch) {
          description = stripHtml(aboutMatch[1]);
        }
      } catch {
        // ignore detail fetch failure
      }
    }

    // Match club if title/description references DIUPS etc.
    let clubId = "diu-students-hub";
    const lowerText = `${title} ${description}`.toLowerCase();
    if (lowerText.includes("diups") || lowerText.includes("shutter")) {
      clubId = clubsByName.get("diu photographic society") || clubId;
    }

    if (!title) continue;
    results.push({
      docId: `ext-sh-${evId}`,
      slug: `sh-event-${evId}`,
      title,
      description: (
        description || `${title} — Daffodil International University Student Hub event.`
      ).slice(0, 4900),
      location: venue.slice(0, 195),
      sourceImageUrl: img,
      clubId,
      department: "Student Affairs",
    });
  }

  return results;
}

function buildUpcomingSchedule(index) {
  // Spread events across distinct dates starting Dec 16, 2026 (2 days apart) with varied times
  const baseUtc = Date.UTC(2026, 11, 16, 0, 0, 0); // 2026-12-16
  const dayOffset = index * 2;
  const slot = TIME_SLOTS[index % TIME_SLOTS.length];

  // Construct +06:00 date cleanly
  const targetDay = new Date(baseUtc + dayOffset * 86_400_000);
  const y = targetDay.getUTCFullYear();
  const m = String(targetDay.getUTCMonth() + 1).padStart(2, "0");
  const d = String(targetDay.getUTCDate()).padStart(2, "0");
  const hh = String(slot.startHour).padStart(2, "0");
  const mm = String(slot.startMin).padStart(2, "0");

  const startDate = new Date(`${y}-${m}-${d}T${hh}:${mm}:00+06:00`);
  const endDate = new Date(
    startDate.getTime() + slot.durationHours * 3_600_000
  );

  return {
    startingTime: admin.firestore.Timestamp.fromDate(startDate),
    endTime: admin.firestore.Timestamp.fromDate(endDate),
    label: `${y}-${m}-${d} ${hh}:${mm} (+06:00)`,
  };
}

async function main() {
  const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
    ? path.resolve(__dirname, process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
    : path.join(__dirname, "serviceAccountKey.json");

  if (!fs.existsSync(serviceAccountPath)) {
    console.error(`Missing service account key at ${serviceAccountPath}`);
    process.exit(1);
  }

  const sa = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));
  admin.initializeApp({
    credential: admin.credential.cert(sa),
    projectId: process.env.FIREBASE_PROJECT_ID || sa.project_id,
  });

  const db = admin.firestore();
  const clubsSnap = await db
    .collection("users")
    .where("role", "==", "club")
    .get();
  const clubsByName = new Map();
  clubsSnap.docs.forEach((docSnap) => {
    const name = (docSnap.data().name || "").toLowerCase();
    if (name) clubsByName.set(name, docSnap.id);
  });

  const [diuEvents, shEvents] = await Promise.all([
    fetchDiuMainEvents(),
    fetchStudentsHubEvents(clubsByName),
  ]);

  const combined = [];
  const seen = new Set();
  for (const ev of [...shEvents, ...diuEvents]) {
    const key = ev.title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    combined.push(ev);
  }

  console.log(
    `Fetched ${shEvents.length} StudentsHub events + ${diuEvents.length} DIU events -> ${combined.length} unique events.`
  );

  for (let i = 0; i < combined.length; i++) {
    const ev = combined[i];
    const schedule = buildUpcomingSchedule(i);
    const imageUrl = await uploadImageToCloudinary(ev.sourceImageUrl, ev.slug);

    await db
      .collection("events")
      .doc(ev.docId)
      .set({
        title: ev.title,
        description: ev.description,
        startingTime: schedule.startingTime,
        endTime: schedule.endTime,
        location: ev.location,
        imageUrl: imageUrl.slice(0, 500),
        clubId: ev.clubId,
        approved: true,
        status: "approved",
        restricted: false,
        interestedUsers: [],
        lovedUsers: [],
        reactCount: 0,
        department: ev.department,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

    console.log(`[seeded] ${schedule.label} | ${ev.title}`);
  }

  console.log(`\nCompleted: ${combined.length} upcoming DIU events seeded.`);
}

main().catch((err) => {
  console.error("Failed to seed external DIU events:", err);
  process.exit(1);
});
