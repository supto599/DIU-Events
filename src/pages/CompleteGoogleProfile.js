import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  reauthenticateWithPopup,
  updateProfile,
} from "firebase/auth";
import {
  arrayUnion,
  collection,
  doc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { FaCamera, FaCheck } from "react-icons/fa";
import { FiLock, FiShield } from "react-icons/fi";
import { auth, db } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import NavBar from "../components/molecules/NavBar";
import { DEPARTMENTS } from "../utils";

export default function CompleteGoogleProfile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const addToast = useToast();

  const currentUser = user || auth.currentUser;

  const [fullName, setFullName] = useState(currentUser?.displayName || "");
  const [studentId, setStudentId] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("");
  const [bio, setBio] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [selectedClubs, setSelectedClubs] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [photo, setPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (currentUser?.displayName && !fullName) {
      setFullName(currentUser.displayName);
    }
  }, [currentUser, fullName]);

  useEffect(() => {
    if (!photo) {
      setPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(photo);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    const fetchClubs = async () => {
      try {
        const snap = await getDocs(
          query(collection(db, "users"), where("role", "==", "club"))
        );
        setClubs(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error("Failed to fetch clubs:", err);
      }
    };
    fetchClubs();
  }, []);

  const validatePassword = (pwd) => {
    const regex =
      /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;
    return regex.test(pwd);
  };

  const uploadImage = async (file) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", "diu_profile");
    const res = await fetch(
      "https://api.cloudinary.com/v1_1/da4tktbus/image/upload",
      { method: "POST", body: formData }
    );
    const data = await res.json();
    if (!res.ok || !data.secure_url) {
      throw new Error(data?.error?.message || "Failed to upload photo.");
    }
    return data.secure_url;
  };

  const linkPasswordIfNeeded = async (activeUser, rawPassword) => {
    const hasPasswordProvider = activeUser.providerData?.some(
      (p) => p.providerId === "password"
    );
    if (hasPasswordProvider || !rawPassword) return;

    const credential = EmailAuthProvider.credential(
      activeUser.email,
      rawPassword
    );
    try {
      await linkWithCredential(activeUser, credential);
    } catch (err) {
      if (err.code === "auth/requires-recent-login") {
        await reauthenticateWithPopup(activeUser, new GoogleAuthProvider());
        await linkWithCredential(activeUser, credential);
      } else {
        throw err;
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const activeUser = auth.currentUser || currentUser;
    if (!activeUser) return;

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      addToast("Please enter your full name.", "error");
      return;
    }

    if (password || confirmPassword) {
      if (password !== confirmPassword) {
        addToast("Passwords do not match!", "error");
        return;
      }
      if (!validatePassword(password)) {
        addToast(
          "Password must be at least 8 characters and include a letter, a number, and a special character.",
          "error",
          5000
        );
        return;
      }
    }

    setSaving(true);
    try {
      let nextPhotoURL = activeUser.photoURL || "";
      if (photo instanceof File) {
        nextPhotoURL = await uploadImage(photo);
      }

      if (password) {
        await linkPasswordIfNeeded(activeUser, password);
      }

      await updateProfile(activeUser, {
        displayName: trimmedName,
        ...(nextPhotoURL ? { photoURL: nextPhotoURL } : {}),
      });

      await setDoc(doc(db, "users", activeUser.uid), {
        uid: activeUser.uid,
        email: activeUser.email,
        fullName: trimmedName,
        displayName: trimmedName,
        studentId: studentId.trim(),
        phone: phone.trim(),
        department,
        bio: bio.trim(),
        photoURL: nextPhotoURL,
        selectedClubs,
        notifications: true,
        role: "student",
        createdAt: new Date(),
        lastLogin: new Date().toISOString(),
      });

      if (selectedClubs.length > 0) {
        await Promise.all(
          selectedClubs.map((clubId) =>
            updateDoc(doc(db, "users", clubId), {
              memberRequests: arrayUnion(activeUser.uid),
            }).catch((err) => {
              console.warn("Could not send club request:", err);
            })
          )
        );
      }

      addToast(
        password
          ? "Profile saved & email login password added!"
          : "Profile saved! Welcome to DIU Events.",
        "success"
      );
      navigate("/home", { replace: true });
    } catch (err) {
      console.error("Error completing Google profile:", err);
      addToast(err.message || "Failed to save profile.", "error", 5000);
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    const activeUser = auth.currentUser || currentUser;
    if (!activeUser) return;

    setSaving(true);
    try {
      await setDoc(doc(db, "users", activeUser.uid), {
        uid: activeUser.uid,
        email: activeUser.email,
        fullName: activeUser.displayName || "User",
        displayName: activeUser.displayName || "User",
        photoURL: activeUser.photoURL || "",
        role: "student",
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
      });
      addToast("Welcome! You can update your profile anytime.", "info");
      navigate("/home", { replace: true });
    } catch (err) {
      console.error("Error skipping onboarding:", err);
      addToast("Failed to continue. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  const avatarSrc = previewUrl || currentUser?.photoURL || "";
  const initial = (fullName || currentUser?.email || "S")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
      <NavBar />

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="bg-white dark:bg-[#131C2E] shadow-xl rounded-2xl p-6 sm:p-10 w-full max-w-2xl border border-slate-200 dark:border-slate-800">
          <div className="text-center mb-8">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-diu-emerald dark:text-emerald-300 text-xs font-semibold uppercase tracking-wider mb-3">
              <FiShield className="w-3.5 h-3.5" /> One-Time Student Setup
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-diu-navy dark:text-white">
              Complete Your Campus Profile
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 max-w-lg mx-auto">
              Customize your DIU profile details and optionally set a password so you can also sign in with email &amp; password later.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Avatar & Name */}
            <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
              <div className="relative w-20 h-20 shrink-0">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt="Profile preview"
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-diu-emerald/50"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-diu-navy text-white font-serif text-2xl font-bold flex items-center justify-center">
                    {initial}
                  </div>
                )}
                <label
                  title="Upload profile photo"
                  className="absolute -bottom-1 -right-1 bg-diu-emerald hover:bg-diu-emerald-dark text-white p-1.5 rounded-lg cursor-pointer shadow transition"
                >
                  <FaCamera className="w-3 h-3" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex-1 w-full text-center sm:text-left">
                <p className="text-sm font-semibold text-diu-navy dark:text-white">
                  Signed in with Google
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {currentUser?.email}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="onboard-fullName"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="onboard-fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                />
              </div>

              <div>
                <label
                  htmlFor="onboard-studentId"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Student ID
                </label>
                <input
                  id="onboard-studentId"
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="XXX-XX-XXXX"
                  pattern="\d{3}-\d{2}-\d{4}"
                  title="Format: xxx-xx-xxxx"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="onboard-department"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Department
                </label>
                <select
                  id="onboard-department"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                >
                  <option value="">-- Select Department --</option>
                  {DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="onboard-phone"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Phone Number
                </label>
                <input
                  id="onboard-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="onboard-bio"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Short Bio
              </label>
              <textarea
                id="onboard-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell us about your interests, batch, or campus clubs..."
                className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm resize-none focus:outline-none focus:ring-2 focus:ring-diu-emerald"
              />
            </div>

            {/* Add Password for Email/Password Login */}
            <div className="p-4 rounded-xl bg-diu-navy/5 dark:bg-slate-800/60 border border-diu-navy/15 dark:border-slate-700 space-y-3">
              <div className="flex items-center gap-2">
                <FiLock className="w-4 h-4 text-diu-emerald" />
                <h2 className="text-sm font-bold text-diu-navy dark:text-white">
                  Set a Login Password (Optional)
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add a password if you also want to sign in with your email and password later (min 8 chars, including a letter, number, and special character).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  placeholder="Add password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                />
                <input
                  type="password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                />
              </div>
            </div>

            {clubs.length > 0 && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  Join Campus Clubs (Optional)
                </label>
                <select
                  value=""
                  onChange={(e) => {
                    const selected = e.target.value;
                    if (selected && !selectedClubs.includes(selected)) {
                      setSelectedClubs([...selectedClubs, selected]);
                    }
                  }}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                >
                  <option value="">-- Choose a Club --</option>
                  {clubs
                    .filter((club) => !selectedClubs.includes(club.id))
                    .map((club) => (
                      <option key={club.id} value={club.id}>
                        {club.name || club.id}
                      </option>
                    ))}
                </select>

                {selectedClubs.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {selectedClubs.map((clubId) => {
                      const clubObj = clubs.find((c) => c.id === clubId);
                      return (
                        <button
                          type="button"
                          key={clubId}
                          onClick={() =>
                            setSelectedClubs(
                              selectedClubs.filter((c) => c !== clubId)
                            )
                          }
                          className="bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-3 py-1 rounded-full text-xs font-semibold hover:bg-red-50 hover:text-red-600 transition"
                        >
                          {clubObj?.name || clubId} ✕
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-3.5 px-6 bg-diu-emerald hover:bg-diu-emerald-dark text-white font-semibold rounded-xl shadow-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-50"
              >
                <FaCheck className="w-4 h-4" />
                {saving ? "Saving Profile..." : "Save & Continue"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSkip}
                className="py-3.5 px-5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl text-sm transition disabled:opacity-50"
              >
                Skip for now
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
