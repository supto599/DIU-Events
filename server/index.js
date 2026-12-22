const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const admin = require("firebase-admin");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const app = express();
const PORT = process.env.PORT || 5001;

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
  })
);
app.use(express.json());

// Initialize Firebase Admin SDK
let hasAdminCredentials = false;
const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
  ? path.resolve(__dirname, process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
  : path.join(__dirname, "serviceAccountKey.json");

if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id,
  });
  hasAdminCredentials = true;
} else if (fs.existsSync(serviceAccountPath)) {
  const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, "utf8"));
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    projectId: process.env.FIREBASE_PROJECT_ID || serviceAccount.project_id,
  });
  hasAdminCredentials = true;
} else {
  // Allows verifyIdToken() using Google's public certs even without a service account key
  admin.initializeApp({
    projectId: process.env.FIREBASE_PROJECT_ID || "diuevents-3ecd4",
  });
}

/**
 * Verifies the Firebase ID token from the Authorization Bearer header.
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing Authorization Bearer token." });
  }

  const idToken = authHeader.slice(7).trim();
  try {
    const decoded = await admin.auth().verifyIdToken(idToken);
    req.user = decoded;
    return next();
  } catch (err) {
    console.error("Token verification failed:", err.message);
    return res.status(401).json({ error: "Invalid or expired auth token." });
  }
}

/**
 * Signs and calls Cloudinary's destroy endpoint to remove an image by publicId.
 */
app.post("/api/delete-cloudinary-image", requireAuth, async (req, res) => {
  const { publicId } = req.body || {};
  if (!publicId || typeof publicId !== "string") {
    return res.status(400).json({ error: "A valid publicId is required." });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return res.status(503).json({
      error:
        "Cloudinary server credentials are incomplete. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server/.env.",
    });
  }

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

    const body = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      api_key: apiKey,
      signature,
    });

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      }
    );

    const data = await response.json();
    if (!response.ok || (data.result !== "ok" && data.result !== "not found")) {
      return res.status(502).json({
        error: data?.error?.message || "Cloudinary image deletion failed.",
        details: data,
      });
    }

    return res.json({ success: true, result: data.result });
  } catch (err) {
    console.error("Error deleting Cloudinary image:", err);
    return res.status(500).json({ error: "Internal error deleting image." });
  }
});

/**
 * Admin-only endpoint to delete both a user's Firebase Auth account and Firestore doc.
 */
app.post("/api/delete-user", requireAuth, async (req, res) => {
  const { uid } = req.body || {};
  if (!uid || typeof uid !== "string") {
    return res.status(400).json({ error: "Target user uid is required." });
  }

  if (!hasAdminCredentials) {
    return res.status(503).json({
      error:
        "Firebase Admin service account credentials are not configured on the server. Add server/serviceAccountKey.json to delete Firebase Auth accounts.",
    });
  }

  try {
    const callerDoc = await admin
      .firestore()
      .collection("users")
      .doc(req.user.uid)
      .get();

    if (!callerDoc.exists || callerDoc.data().role !== "admin") {
      return res.status(403).json({ error: "Admin privileges required." });
    }

    if (uid === req.user.uid) {
      return res.status(400).json({ error: "Admins cannot delete their own account." });
    }

    try {
      await admin.auth().deleteUser(uid);
    } catch (authErr) {
      if (authErr.code !== "auth/user-not-found") {
        throw authErr;
      }
    }

    await admin.firestore().collection("users").doc(uid).delete();
    return res.json({ success: true });
  } catch (err) {
    console.error("Error deleting user:", err);
    return res.status(500).json({ error: err.message || "Failed to delete user." });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    cloudinaryConfigured: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    ),
    firebaseAdminConfigured: hasAdminCredentials,
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`DIU Events backend running on http://localhost:${PORT}`);
  });
}

module.exports = app;
