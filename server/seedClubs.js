const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const admin = require("firebase-admin");

const BASE_URL = "https://clubs.daffodilvarsity.edu.bd";
const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || "da4tktbus";
const CLOUDINARY_UPLOAD_PRESET =
  process.env.CLOUDINARY_UPLOAD_PRESET || "diu_profile";

function decodeEntities(str) {
  return str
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

function extractClubDetails(html, slug) {
  const nameMatch = html.match(/<h1[^>]*class="heading_one"[^>]*>([\s\S]*?)<\/h1>/i);
  const name = nameMatch
    ? decodeEntities(nameMatch[1].replace(/<[^>]+>/g, ""))
    : slug.toUpperCase();

  const aboutSec = html.match(/<section id="about"[\s\S]*?<\/section>/i)?.[0] || "";
  const aboutParagraphs = [...aboutSec.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((m) => decodeEntities(m[1].replace(/<[^>]+>/g, " ")))
    .filter(Boolean);

  let description = aboutParagraphs.join("\n\n");
  if (!description) {
    const fTextMatch = html.match(/<div class="f_text">([\s\S]*?)<\/div>/i);
    if (fTextMatch) {
      description = decodeEntities(fTextMatch[1].replace(/<[^>]+>/g, " "));
    }
  }
  if (description.length > 2900) {
    description = description.slice(0, 2897) + "...";
  }

  const logoMatch = html.match(
    /<img[^>]+src="(https?:\/\/clubs\.daffodilvarsity\.edu\.bd\/images\/club\/logo\/[^"]+)"/i
  );
  const sourceLogoUrl = logoMatch ? logoMatch[1] : "";

  const emails = [
    ...new Set(
      html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []
    ),
  ];
  const email = (emails[0] || `${slug.toLowerCase()}@diu.edu.bd`).toLowerCase();

  return { slug, name, description, email, sourceLogoUrl };
}

async function uploadLogoToCloudinary(sourceUrl, slug) {
  if (!sourceUrl) return { logoUrl: "", logoPublicId: "" };
  try {
    const imgRes = await fetch(sourceUrl);
    if (!imgRes.ok) {
      throw new Error(`HTTP ${imgRes.status}`);
    }
    const contentType = imgRes.headers.get("content-type") || "image/png";
    const buffer = await imgRes.arrayBuffer();
    const ext = sourceUrl.split(".").pop()?.split("?")[0] || "png";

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
    return {
      logoUrl: data.secure_url,
      logoPublicId: data.public_id || "",
    };
  } catch (err) {
    console.warn(`Logo upload fallback for ${slug}:`, err.message);
    return { logoUrl: sourceUrl, logoPublicId: "" };
  }
}

async function main() {
  const passwordArg = process.argv.find((a) => a.startsWith("--password="));
  const password =
    (passwordArg ? passwordArg.slice("--password=".length) : "") ||
    process.env.CLUB_DEFAULT_PASSWORD;

  if (!password || password.length < 6) {
    console.error(
      "Provide a shared password (min 6 chars) via CLUB_DEFAULT_PASSWORD env var or --password=... flag."
    );
    process.exit(1);
  }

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
  const homeRes = await fetch(BASE_URL);
  if (!homeRes.ok) {
    throw new Error(`Failed to fetch ${BASE_URL}: HTTP ${homeRes.status}`);
  }
  const homeHtml = await homeRes.text();
  const clubUrls = [
    ...new Set(
      [
        ...homeHtml.matchAll(
          /href="(https?:\/\/clubs\.daffodilvarsity\.edu\.bd\/club\/[^"]+)"/gi
        ),
      ].map((m) => m[1])
    ),
  ];

  console.log(`Found ${clubUrls.length} clubs. Seeding into Firebase...`);

  const summary = [];
  for (const url of clubUrls) {
    const slug = url.split("/").pop();
    const pageRes = await fetch(url);
    if (!pageRes.ok) {
      console.warn(`Skipping ${url}: HTTP ${pageRes.status}`);
      continue;
    }
    const html = await pageRes.text();
    const club = extractClubDetails(html, slug);
    const { logoUrl, logoPublicId } = await uploadLogoToCloudinary(
      club.sourceLogoUrl,
      slug
    );

    let userRecord;
    let action = "created";
    try {
      userRecord = await admin.auth().createUser({
        email: club.email,
        password,
        displayName: club.name,
        ...(logoUrl ? { photoURL: logoUrl } : {}),
      });
    } catch (authErr) {
      if (authErr.code === "auth/email-already-exists") {
        const existing = await admin.auth().getUserByEmail(club.email);
        userRecord = await admin.auth().updateUser(existing.uid, {
          password,
          displayName: club.name,
          ...(logoUrl ? { photoURL: logoUrl } : {}),
        });
        action = "updated";
      } else {
        throw authErr;
      }
    }

    const docRef = db.collection("users").doc(userRecord.uid);
    const existingDoc = await docRef.get();
    const existingData = existingDoc.exists ? existingDoc.data() : {};

    await docRef.set(
      {
        uid: userRecord.uid,
        name: club.name,
        email: club.email,
        role: "club",
        description: club.description,
        logoUrl,
        ...(logoPublicId ? { logoPublicId } : {}),
        members: Array.isArray(existingData.members) ? existingData.members : [],
        memberRequests: Array.isArray(existingData.memberRequests)
          ? existingData.memberRequests
          : [],
        createdAt:
          existingData.createdAt || admin.firestore.FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    summary.push({
      slug,
      action,
      uid: userRecord.uid,
      name: club.name,
      email: club.email,
      hasLogo: Boolean(logoUrl),
      descLength: club.description.length,
    });
    console.log(`[${action}] ${club.name} <${club.email}> (${userRecord.uid})`);
  }

  console.log(`\nCompleted: ${summary.length} clubs processed.`);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
