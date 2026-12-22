import React, { useState, useEffect } from "react";
import { FaCamera, FaSave } from "react-icons/fa";
import { auth, db } from "../lib/firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import {
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updateProfile,
} from "firebase/auth";
import AdminNavBar from "../components/organisms/AdminNavBar";
import Skeleton from "../components/atoms/Skeleton";
import { useToast } from "../hooks/useToast";
import { deleteCloudinaryImage } from "../services/backendApi";

const AdminProfile = () => {
  const addToast = useToast();
  const [adminData, setAdminData] = useState({
    name: "",
    email: "",
    role: "Admin",
    logoUrl: "",
    logoPublicId: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [imgError, setImgError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordMsg, setPasswordMsg] = useState("");

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    setImgError(false);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  useEffect(() => {
    const fetchAdminData = async () => {
      if (!auth.currentUser) {
        setLoading(false);
        return;
      }
      try {
        const docRef = doc(db, "users", auth.currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setAdminData({
            name: docSnap.data().name || auth.currentUser.displayName || "",
            email: auth.currentUser.email,
            role: "Admin",
            logoUrl: docSnap.data().logoUrl || auth.currentUser.photoURL || "",
            logoPublicId: docSnap.data().logoPublicId || "",
          });
        }
      } catch (err) {
        console.error("Error fetching admin profile:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAdminData();
  }, []);

  const handleInputChange = (e) => {
    setAdminData({ ...adminData, [e.target.name]: e.target.value });
  };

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
      if (!res.ok || !data.secure_url) {
        throw new Error(data?.error?.message || "Image upload failed");
      }
      return data;
    } catch (err) {
      console.error("Image upload failed:", err);
      return null;
    }
  };

  const handleProfileUpdate = async () => {
    if (!auth.currentUser) return;
    setUpdating(true);
    try {
      let imageData = null;
      const previousPublicId = adminData.logoPublicId;

      if (selectedFile) {
        imageData = await uploadImage(selectedFile);
        if (!imageData?.secure_url) {
          throw new Error("Failed to upload profile image.");
        }

        await updateProfile(auth.currentUser, {
          photoURL: imageData.secure_url,
          displayName: adminData.name,
        });
      } else {
        await updateProfile(auth.currentUser, {
          displayName: adminData.name,
        });
      }

      const docRef = doc(db, "users", auth.currentUser.uid);
      const nextLogoUrl = imageData ? imageData.secure_url : adminData.logoUrl;
      const nextPublicId = imageData
        ? imageData.public_id || ""
        : adminData.logoPublicId || "";
      await updateDoc(docRef, {
        name: adminData.name,
        logoUrl: nextLogoUrl,
        logoPublicId: nextPublicId,
      });

      if (imageData && previousPublicId && previousPublicId !== imageData.public_id) {
        try {
          await deleteCloudinaryImage(previousPublicId);
        } catch (cleanupErr) {
          console.warn("Could not delete old Cloudinary image:", cleanupErr.message);
        }
      }

      setAdminData({
        ...adminData,
        logoUrl: nextLogoUrl,
        logoPublicId: nextPublicId,
      });
      setSelectedFile(null);
      setImgError(false);
      addToast("Admin profile updated successfully!", "success");
    } catch (err) {
      console.error(err);
      addToast("Failed to update profile.", "error");
    }
    setUpdating(false);
  };

  const handlePasswordChange = async () => {
    setPasswordMsg("");
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordMsg("New password and confirm password do not match.");
      return;
    }
    try {
      const credential = EmailAuthProvider.credential(
        auth.currentUser.email,
        passwords.currentPassword
      );
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, passwords.newPassword);
      addToast("Password updated successfully!", "success");
      setPasswordMsg("");
      setPasswords({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      console.error(err);
      setPasswordMsg("Failed to update password. Check your current password.");
    }
  };

  const avatarSrc = !imgError ? previewUrl || adminData.logoUrl : "";
  const initial = (adminData.name || adminData.email || "A")
    .trim()
    .charAt(0)
    .toUpperCase();

  if (loading) {
    return (
      <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
        <AdminNavBar />
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <Skeleton variant="card" className="h-48" />
          <Skeleton variant="card" className="h-56" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <AdminNavBar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Identity Banner */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="h-28 bg-gradient-to-r from-diu-navy via-diu-navy-dark to-diu-gold/80 relative" />
          <div className="px-6 pb-6">
            <div className="relative z-10 flex items-end gap-4 -mt-12 mb-4">
              <div className="relative w-24 h-24 shrink-0">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt="Admin"
                    onError={() => setImgError(true)}
                    className="w-24 h-24 rounded-2xl object-cover border-4 border-white dark:border-[#131C2E] shadow-md bg-white"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-2xl border-4 border-white dark:border-[#131C2E] shadow-md bg-diu-navy text-white font-serif text-3xl font-bold flex items-center justify-center">
                    {initial}
                  </div>
                )}

                <label
                  title="Change profile photo"
                  className="absolute -bottom-1 -right-1 bg-diu-emerald hover:bg-diu-emerald-dark text-white p-2 rounded-lg cursor-pointer shadow transition"
                >
                  <FaCamera className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-diu-navy dark:text-white">
              {adminData.name || "DIU Administrator"}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {adminData.email}
            </p>
            <span className="inline-block mt-2.5 px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 text-xs font-semibold">
              Administrator
            </span>
          </div>
        </section>

        {/* Profile Info Form */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 space-y-4">
          <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white">
            Profile Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                name="name"
                value={adminData.name}
                onChange={handleInputChange}
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Email (Read-only)
              </label>
              <input
                type="email"
                value={adminData.email}
                readOnly
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleProfileUpdate}
              disabled={updating}
              className="inline-flex items-center gap-2 bg-diu-emerald hover:bg-diu-emerald-dark text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition disabled:opacity-50"
            >
              <FaSave className="w-4 h-4" />
              {updating ? "Updating..." : "Update Profile"}
            </button>
          </div>
        </section>

        {/* Password Change */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 space-y-4">
          <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white">
            Account Security
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="password"
              placeholder="Current Password"
              value={passwords.currentPassword}
              onChange={(e) =>
                setPasswords({ ...passwords, currentPassword: e.target.value })
              }
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            />
            <input
              type="password"
              placeholder="New Password"
              value={passwords.newPassword}
              onChange={(e) =>
                setPasswords({ ...passwords, newPassword: e.target.value })
              }
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            />
            <input
              type="password"
              placeholder="Confirm New Password"
              value={passwords.confirmPassword}
              onChange={(e) =>
                setPasswords({ ...passwords, confirmPassword: e.target.value })
              }
              className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            />
          </div>
          {passwordMsg && (
            <p className="text-sm text-red-600 dark:text-red-400">{passwordMsg}</p>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handlePasswordChange}
              className="bg-diu-navy hover:bg-diu-navy-dark dark:bg-diu-emerald dark:hover:bg-diu-emerald-dark text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition"
            >
              Change Password
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default AdminProfile;
