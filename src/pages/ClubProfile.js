import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  updateProfile,
} from "firebase/auth";
import { FaCamera, FaSave } from "react-icons/fa";
import {
  FiArrowRight,
  FiCalendar,
  FiEdit2,
  FiExternalLink,
  FiX,
} from "react-icons/fi";
import { auth, db } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import ClubNavBar from "../components/organisms/ClubNavBar";
import Skeleton from "../components/atoms/Skeleton";
import { formatDate } from "../utils";

export default function ClubProfile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const addToast = useToast();

  const [club, setClub] = useState({
    logo: "",
    name: "",
    email: "",
    description: "",
    totalMembers: 0,
    events: [],
  });
  const [savedProfile, setSavedProfile] = useState({
    name: "",
    description: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [imgError, setImgError] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  useEffect(() => {
    const fetchClubData = async () => {
      if (!user?.uid) {
        setLoading(false);
        return;
      }

      try {
        const clubSnap = await getDoc(doc(db, "users", user.uid));
        const clubData = clubSnap.exists() ? clubSnap.data() : {};

        const eventsQuery = query(
          collection(db, "events"),
          where("clubId", "==", user.uid)
        );
        const eventsSnap = await getDocs(eventsQuery);
        const eventsList = eventsSnap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        const loadedName = clubData.name || user.displayName || "Club";
        const loadedDescription = clubData.description || "";

        setClub({
          logo: clubData.logoUrl || clubData.photoURL || user.photoURL || "",
          name: loadedName,
          email: clubData.email || user.email || "",
          description: loadedDescription,
          totalMembers: clubData.members?.length || 0,
          events: eventsList,
        });
        setSavedProfile({
          name: loadedName,
          description: loadedDescription,
        });
        setImgError(false);
      } catch (err) {
        console.error("Failed to fetch club profile:", err);
        addToast("Failed to load club profile.", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchClubData();
  }, [user, addToast]);

  const handleChange = (e) => {
    setClub({ ...club, [e.target.name]: e.target.value });
  };

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setImgError(false);
    const reader = new FileReader();
    reader.onloadend = () => {
      setPreviewUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handlePasswordChange = (e) => {
    setPassword({ ...password, [e.target.name]: e.target.value });
  };

  const handleCancelEdit = () => {
    setClub((prev) => ({
      ...prev,
      name: savedProfile.name,
      description: savedProfile.description,
    }));
    setSelectedFile(null);
    setPreviewUrl("");
    setImgError(false);
    setEditMode(false);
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
      throw new Error(data?.error?.message || "Failed to upload club logo.");
    }
    return data.secure_url;
  };

  const handleSave = async () => {
    if (!auth.currentUser) return;
    const trimmedName = club.name.trim();
    const trimmedDescription = club.description.trim();
    if (!trimmedName) {
      addToast("Club name cannot be empty.", "error");
      return;
    }

    setSaving(true);
    try {
      let logoUrl = club.logo;
      if (selectedFile) {
        logoUrl = await uploadImage(selectedFile);
        await updateProfile(auth.currentUser, {
          displayName: trimmedName,
          photoURL: logoUrl,
        });
      } else {
        await updateProfile(auth.currentUser, {
          displayName: trimmedName,
        });
      }

      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        name: trimmedName,
        description: trimmedDescription,
        logoUrl,
      });

      setClub((prev) => ({
        ...prev,
        name: trimmedName,
        description: trimmedDescription,
        logo: logoUrl,
      }));
      setSavedProfile({
        name: trimmedName,
        description: trimmedDescription,
      });
      setSelectedFile(null);
      setPreviewUrl("");
      setImgError(false);
      setEditMode(false);
      addToast("Club profile saved!", "success");
    } catch (err) {
      console.error("Error saving club profile:", err);
      addToast("Failed to save profile changes.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSave = async () => {
    if (!auth.currentUser) return;
    if (password.newPassword !== password.confirmPassword) {
      addToast("New password and confirm password do not match!", "error");
      return;
    }
    if (!password.oldPassword || password.newPassword.length < 6) {
      addToast("Enter your current password and a new password (min 6 chars).", "error");
      return;
    }

    try {
      const credential = EmailAuthProvider.credential(
        auth.currentUser.email,
        password.oldPassword
      );
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, password.newPassword);
      addToast("Password updated successfully!", "success");
      setPassword({ oldPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      console.error("Failed to update password:", err);
      addToast("Failed to update password. Check your current password.", "error");
    }
  };

  const logoSrc = !imgError ? previewUrl || club.logo : "";
  const initial = (club.name || "C").trim().charAt(0).toUpperCase();

  if (loading) {
    return (
      <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
        <ClubNavBar />
        <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
          <Skeleton variant="card" className="h-52" />
          <Skeleton variant="card" className="h-48" />
          <Skeleton variant="card" className="h-48" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <ClubNavBar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Club Identity Card Header */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="h-28 bg-gradient-to-r from-diu-navy via-diu-navy-dark to-diu-emerald relative">
            <div className="absolute top-4 right-5 hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-white text-xs font-semibold tracking-wider uppercase">
              DIU Club Portal
            </div>
          </div>
          <div className="px-6 pb-6">
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 mb-4">
              <div className="relative w-24 h-24 shrink-0">
                {logoSrc ? (
                  <img
                    src={logoSrc}
                    alt={club.name}
                    onError={() => setImgError(true)}
                    className="w-24 h-24 rounded-2xl object-contain p-1 border-4 border-white dark:border-[#131C2E] shadow-md bg-white"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-2xl border-4 border-white dark:border-[#131C2E] shadow-md bg-diu-navy text-white font-serif text-3xl font-bold flex items-center justify-center">
                    {initial}
                  </div>
                )}

                <label
                  title="Change club logo"
                  className="absolute -bottom-1 -right-1 bg-diu-emerald hover:bg-diu-emerald-dark text-white p-2 rounded-lg cursor-pointer shadow transition"
                >
                  <FaCamera className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedFile && !editMode && (
                  <>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="px-4 py-2 bg-diu-emerald hover:bg-diu-emerald-dark text-white rounded-lg text-sm font-semibold transition disabled:opacity-50"
                    >
                      {saving ? "Saving Logo..." : "Save New Logo"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setPreviewUrl("");
                        setImgError(false);
                      }}
                      className="px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg text-sm font-semibold"
                    >
                      Cancel Logo
                    </button>
                  </>
                )}

                {editMode ? (
                  <>
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-semibold transition disabled:opacity-50"
                    >
                      <FiX className="w-4 h-4" /> Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSave}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-diu-emerald hover:bg-diu-emerald-dark text-white rounded-lg text-sm font-semibold transition disabled:opacity-50"
                    >
                      <FaSave className="w-3.5 h-3.5" />
                      {saving ? "Saving..." : "Save Changes"}
                    </button>
                  </>
                ) : (
                  <>
                    {user?.uid && (
                      <button
                        type="button"
                        onClick={() => navigate(`/club/${user.uid}`)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-semibold transition"
                      >
                        <FiExternalLink className="w-3.5 h-3.5" /> Public Page
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditMode(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-diu-navy/10 hover:bg-diu-navy/15 dark:bg-slate-800 dark:hover:bg-slate-700 text-diu-navy dark:text-slate-200 rounded-lg text-sm font-semibold transition"
                    >
                      <FiEdit2 className="w-3.5 h-3.5" /> Edit Profile
                    </button>
                  </>
                )}
              </div>
            </div>

            {editMode ? (
              <div className="space-y-1.5 max-w-lg">
                <label
                  htmlFor="club-name-input"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                >
                  Club Name
                </label>
                <input
                  id="club-name-input"
                  type="text"
                  name="name"
                  value={club.name}
                  onChange={handleChange}
                  placeholder="Enter club name"
                  className="font-serif text-xl sm:text-2xl font-bold px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-diu-navy dark:text-white w-full focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                />
              </div>
            ) : (
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-diu-navy dark:text-white break-words">
                {club.name}
              </h1>
            )}
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 break-all">
              {club.email}
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 text-xs font-semibold tabular-nums">
                {club.totalMembers} Members
              </span>
              <span className="px-2.5 py-1 rounded-md bg-diu-navy/10 dark:bg-slate-800 text-diu-navy dark:text-slate-200 text-xs font-semibold tabular-nums">
                {club.events.length} Events
              </span>
            </div>
          </div>
        </section>

        {/* Description Section */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white">
              About Club
            </h2>
            {!editMode && (
              <button
                type="button"
                onClick={() => setEditMode(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-diu-navy/10 hover:bg-diu-navy/15 dark:bg-slate-800 dark:hover:bg-slate-700 text-diu-navy dark:text-slate-200 rounded-lg text-xs font-semibold transition"
              >
                <FiEdit2 className="w-3.5 h-3.5" /> Edit
              </button>
            )}
          </div>
          {editMode ? (
            <textarea
              name="description"
              aria-label="About Club"
              value={club.description}
              onChange={handleChange}
              placeholder="Write a brief overview of your club, mission, and activities..."
              rows={4}
              className="w-full p-3.5 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald transition resize-y"
            />
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words">
              {club.description || "No description provided yet."}
            </p>
          )}
          {editMode && (
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold transition disabled:opacity-50"
              >
                <FiX className="w-4 h-4" /> Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-diu-emerald hover:bg-diu-emerald-dark text-white rounded-xl text-sm font-semibold transition disabled:opacity-50"
              >
                <FaSave className="w-4 h-4" />
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          )}
        </section>

        {/* All Events Section */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6">
          <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
            <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white">
              Club Events
            </h2>
            <button
              type="button"
              onClick={() => navigate("/club-events-management")}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-diu-emerald hover:text-diu-emerald-dark dark:text-emerald-400 transition"
            >
              Manage Events <FiArrowRight className="w-4 h-4" />
            </button>
          </div>
          {club.events.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No events created yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {club.events.map((event) => {
                const status =
                  event.status || (event.approved ? "approved" : "pending");
                const statusClass =
                  status === "approved"
                    ? "bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300"
                    : status === "rejected"
                      ? "bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-300"
                      : "bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300";

                return (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => navigate(`/event/${event.id}`)}
                    className="w-full text-left p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-diu-emerald/60 transition flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-diu-navy dark:text-white truncate">
                          {event.title}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold capitalize shrink-0 ${statusClass}`}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1 tabular-nums">
                        <FiCalendar className="w-3.5 h-3.5 text-diu-gold shrink-0" />
                        {formatDate(event.startingTime) || "Date TBD"}
                      </p>
                    </div>
                    <FiArrowRight className="w-4 h-4 text-diu-navy dark:text-emerald-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Password Change Section */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6">
          <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white mb-4">
            Account Security
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="password"
              name="oldPassword"
              value={password.oldPassword}
              onChange={handlePasswordChange}
              placeholder="Current Password"
              className="p-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            />
            <input
              type="password"
              name="newPassword"
              value={password.newPassword}
              onChange={handlePasswordChange}
              placeholder="New Password"
              className="p-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            />
            <input
              type="password"
              name="confirmPassword"
              value={password.confirmPassword}
              onChange={handlePasswordChange}
              placeholder="Confirm New Password"
              className="p-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            />
          </div>
          <div className="flex justify-end mt-4">
            <button
              type="button"
              onClick={handlePasswordSave}
              className="px-5 py-2.5 bg-diu-navy hover:bg-diu-navy-dark dark:bg-diu-emerald dark:hover:bg-diu-emerald-dark text-white rounded-xl text-sm font-semibold transition"
            >
              Update Password
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
