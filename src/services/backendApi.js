import { auth } from "../lib/firebase";

const API_BASE = process.env.REACT_APP_API_URL || "";

async function getAuthHeaders() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be signed in to perform this action.");
  }
  const token = await user.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };
}

export async function deleteCloudinaryImage(publicId) {
  if (!publicId) return { skipped: true };
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/api/delete-cloudinary-image`, {
    method: "POST",
    headers,
    body: JSON.stringify({ publicId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Failed to delete image from Cloudinary.");
  }
  return data;
}

export async function deleteUserAccount(uid) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/api/delete-user`, {
    method: "POST",
    headers,
    body: JSON.stringify({ uid }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(data.error || "Failed to delete user account.");
    error.status = res.status;
    throw error;
  }
  return data;
}
