import React, { useState } from "react";
import { initializeApp } from "firebase/app";
import { db, auth } from "../lib/firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import {
  createUserWithEmailAndPassword,
  getAuth,
  inMemoryPersistence,
  setPersistence,
} from "firebase/auth";
import AdminNavBar from "../components/organisms/AdminNavBar";

const clubAccountAuth = getAuth(
  initializeApp(auth.app.options, "club-account-creation")
);

const AdminAddClub = () => {
  const [clubName, setClubName] = useState("");
  const [email, setEmail] = useState("");
  const [description, setDescription] = useState("");
  const [password, setPassword] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const uploadImage = async (file) => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", "diu_profile");

      const res = await fetch(
        "https://api.cloudinary.com/v1_1/da4tktbus/image/upload",
        { method: "POST", body: formData }
      );
      const data = await res.json();
      if (!res.ok || !data.secure_url) return null;
      return data.secure_url;
    } catch (err) {
      console.error("Image upload failed:", err);
      return null;
    }
  };

  const handleAddClub = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccessMsg("");
    setErrorMsg("");

    if (!clubName || !email || !password) {
      setErrorMsg("Name, Email, and Password are required");
      setLoading(false);
      return;
    }

    try {
      let logoUrl = "";
      if (selectedFile) {
        const uploadedUrl = await uploadImage(selectedFile);
        if (!uploadedUrl) {
          setErrorMsg("Failed to upload logo");
          setLoading(false);
          return;
        }
        logoUrl = uploadedUrl;
      }

      await setPersistence(clubAccountAuth, inMemoryPersistence);
      const userCredential = await createUserWithEmailAndPassword(
        clubAccountAuth,
        email,
        password
      );
      const uid = userCredential.user.uid;

      const newClubRef = doc(db, "users", uid);
      await setDoc(newClubRef, {
        uid,
        name: clubName,
        email,
        role: "club",
        description: description || "",
        logoUrl,
        members: [],
        memberRequests: [],
        createdAt: serverTimestamp(),
      });

      setSuccessMsg("Club account created successfully!");
      setClubName("");
      setEmail("");
      setPassword("");
      setDescription("");
      setSelectedFile(null);
    } catch (error) {
      console.error(error);
      setErrorMsg(error.message || "Failed to create club account.");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <AdminNavBar />

      <main className="max-w-xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8">
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
              Campus Societies
            </p>
            <h1 className="font-serif text-3xl font-bold text-diu-navy dark:text-white mt-1">
              Add New Club
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Register an official DIU student club account with login credentials.
            </p>
          </div>

          {successMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-diu-emerald dark:text-emerald-300 text-sm font-medium">
              {successMsg}
            </div>
          )}
          {errorMsg && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleAddClub} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Club Name
              </label>
              <input
                type="text"
                placeholder="Club Name"
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Official Club Email
              </label>
              <input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Initial Password
              </label>
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Description (Optional)
              </label>
              <textarea
                placeholder="Description (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald resize-none"
                rows={3}
              />
            </div>

            <div className="flex items-center gap-4 pt-1">
              {selectedFile ? (
                <img
                  src={URL.createObjectURL(selectedFile)}
                  alt="Preview"
                  className="w-16 h-16 rounded-xl object-cover border border-slate-300 dark:border-slate-600"
                />
              ) : (
                <div className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center text-slate-400 text-lg">
                  📷
                </div>
              )}
              <label className="cursor-pointer inline-flex items-center px-4 py-2 bg-diu-navy/10 hover:bg-diu-navy/15 dark:bg-slate-800 dark:hover:bg-slate-700 text-diu-navy dark:text-slate-200 text-sm font-semibold rounded-xl transition">
                Choose Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 bg-diu-emerald hover:bg-diu-emerald-dark disabled:opacity-50 text-white py-3 rounded-xl font-semibold text-sm transition"
            >
              {loading ? "Creating..." : "Add Club"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};

export default AdminAddClub;
