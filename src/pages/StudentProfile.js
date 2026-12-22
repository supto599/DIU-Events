import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FaCamera, FaSave } from "react-icons/fa";
import {
  FiCalendar,
  FiLogOut,
  FiMapPin,
  FiArrowRight,
  FiEdit2,
  FiX,
} from "react-icons/fi";
import { auth, db } from "../lib/firebase";
import {
  doc,
  getDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import {
  updatePassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  updateProfile,
  signOut,
} from "firebase/auth";
import NavBar from "../components/molecules/NavBar";
import Footer from "../components/organisms/Footer";
import Skeleton from "../components/atoms/Skeleton";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import { DEPARTMENTS, formatDateTime } from "../utils";

export default function StudentProfile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const addToast = useToast();

  const [editMode, setEditMode] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [profileImage, setProfileImage] = useState("");
  const [imgError, setImgError] = useState(false);
  const [personalInfo, setPersonalInfo] = useState({
    fullName: "",
    email: "",
    phone: "",
    bio: "",
    studentId: "",
    department: "",
  });
  const [passwordInfo, setPasswordInfo] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [joinedClubs, setJoinedClubs] = useState([]);
  const [pendingClubs, setPendingClubs] = useState([]);
  const [registeredEventsList, setRegisteredEventsList] = useState([]);
  const [loading, setLoading] = useState(true);

  const [passwordLinked, setPasswordLinked] = useState(false);

  const hasPasswordProvider =
    passwordLinked ||
    Boolean(user?.providerData?.some((p) => p.providerId === "password"));

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return undefined;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    setImgError(false);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  useEffect(() => {
    const fetchData = async () => {
      if (!user?.uid) {
        setLoading(false);
        return;
      }

      try {
        const studentUid = user.uid;
        const userRef = doc(db, "users", studentUid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          setLoading(false);
          return;
        }

        const userData = userSnap.data();

        setPersonalInfo({
          fullName:
            userData.fullName ||
            userData.displayName ||
            user.displayName ||
            "",
          email: user.email || userData.email || "",
          phone: userData.phone || "",
          bio: userData.bio || "",
          studentId: userData.studentId || "",
          department: userData.department || "",
        });

        setProfileImage(userData.photoURL || user.photoURL || "");
        setImgError(false);

        const [clubsSnap, eventsSnap] = await Promise.all([
          getDocs(query(collection(db, "users"), where("role", "==", "club"))),
          getDocs(query(collection(db, "events"), where("approved", "==", true))),
        ]);

        const allClubs = clubsSnap.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));

        const joined = allClubs.filter((u) => u.members?.includes(studentUid));
        const pending = allClubs.filter(
          (u) =>
            (userData.selectedClubs?.includes(u.id) ||
              u.memberRequests?.includes(studentUid)) &&
            !joined.some((j) => j.id === u.id)
        );

        setJoinedClubs(joined);
        setPendingClubs(pending);

        const registeredIds = new Set(userData.registeredEvents || []);
        const regEvents = await Promise.all(
          eventsSnap.docs
            .filter((d) => {
              const eventData = d.data();
              return (
                eventData.interestedUsers?.includes(studentUid) ||
                registeredIds.has(d.id)
              );
            })
            .map(async (d) => {
              const registrationSnap = await getDoc(
                doc(db, "events", d.id, "registrations", studentUid)
              );
              return {
                id: d.id,
                ...d.data(),
                registrationStatus: registrationSnap.exists()
                  ? registrationSnap.data().status || "pending"
                  : "pending",
              };
            })
          );
        setRegisteredEventsList(regEvents);
      } catch (err) {
        console.error("Failed to fetch profile:", err);
        addToast("Failed to load profile data.", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user, addToast]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate("/login");
    } catch (err) {
      console.error(err);
      addToast("Failed to sign out.", "error");
    }
  };

  const handlePersonalChange = (e) =>
    setPersonalInfo({ ...personalInfo, [e.target.name]: e.target.value });

  const handlePasswordChange = (e) =>
    setPasswordInfo({ ...passwordInfo, [e.target.name]: e.target.value });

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
      throw new Error(data?.error?.message || "Failed to upload image");
    }
    return data;
  };

  const savePhotoOnly = async () => {
    if (!selectedFile || !auth.currentUser) return;
    setSavingPhoto(true);
    try {
      const imageData = await uploadImage(selectedFile);
      await updateProfile(auth.currentUser, { photoURL: imageData.secure_url });
      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        photoURL: imageData.secure_url,
      });
      setProfileImage(imageData.secure_url);
      setSelectedFile(null);
      setImgError(false);
      addToast("Profile photo updated!", "success");
    } catch (err) {
      console.error(err);
      addToast("Failed to update profile photo.", "error");
    } finally {
      setSavingPhoto(false);
    }
  };

  const savePersonalInfo = async () => {
    if (!auth.currentUser) return;
    setSavingInfo(true);
    try {
      let nextPhotoUrl = profileImage;
      if (selectedFile) {
        const imageData = await uploadImage(selectedFile);
        nextPhotoUrl = imageData.secure_url;
      }

      await updateProfile(auth.currentUser, {
        displayName: personalInfo.fullName,
        ...(nextPhotoUrl ? { photoURL: nextPhotoUrl } : {}),
      });

      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        fullName: personalInfo.fullName,
        phone: personalInfo.phone,
        department: personalInfo.department,
        bio: personalInfo.bio,
        photoURL: nextPhotoUrl,
      });

      setProfileImage(nextPhotoUrl);
      setSelectedFile(null);
      setImgError(false);
      setEditMode(false);
      addToast("Personal information saved!", "success");
    } catch (err) {
      console.error(err);
      addToast("Failed to save personal information.", "error");
    } finally {
      setSavingInfo(false);
    }
  };

  const changePassword = async () => {
    if (!auth.currentUser) return;
    if (passwordInfo.newPassword !== passwordInfo.confirmPassword) {
      addToast("New password and confirm password do not match.", "error");
      return;
    }
    if (!passwordInfo.oldPassword || passwordInfo.newPassword.length < 6) {
      addToast("Enter your current password and a new password (min 6 chars).", "error");
      return;
    }

    try {
      const credential = EmailAuthProvider.credential(
        auth.currentUser.email,
        passwordInfo.oldPassword
      );
      await reauthenticateWithCredential(auth.currentUser, credential);
      await updatePassword(auth.currentUser, passwordInfo.newPassword);
      addToast("Password changed successfully!", "success");
      setPasswordInfo({
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      console.error(err);
      addToast("Failed to change password. Check your current password.", "error");
    }
  };

  const addLoginPassword = async () => {
    const activeUser = auth.currentUser;
    if (!activeUser) return;

    if (passwordInfo.newPassword !== passwordInfo.confirmPassword) {
      addToast("New password and confirm password do not match.", "error");
      return;
    }

    const pwdRegex =
      /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;
    if (!pwdRegex.test(passwordInfo.newPassword)) {
      addToast(
        "Password must be at least 8 characters and include a letter, a number, and a special character.",
        "error",
        5000
      );
      return;
    }

    const credential = EmailAuthProvider.credential(
      activeUser.email,
      passwordInfo.newPassword
    );
    try {
      await linkWithCredential(activeUser, credential);
      setPasswordLinked(true);
      addToast("Password added! You can now also sign in with email & password.", "success");
      setPasswordInfo({
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      if (err.code === "auth/requires-recent-login") {
        try {
          await reauthenticateWithPopup(activeUser, new GoogleAuthProvider());
          await linkWithCredential(activeUser, credential);
          setPasswordLinked(true);
          addToast("Password added! You can now also sign in with email & password.", "success");
          setPasswordInfo({
            oldPassword: "",
            newPassword: "",
            confirmPassword: "",
          });
          return;
        } catch (reauthErr) {
          console.error(reauthErr);
        }
      }
      console.error(err);
      addToast(err.message || "Failed to add login password.", "error");
    }
  };

  const avatarSrc = !imgError ? previewUrl || profileImage : "";
  const initials = (personalInfo.fullName || personalInfo.email || "S")
    .trim()
    .charAt(0)
    .toUpperCase();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
        <NavBar />
        <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
          <Skeleton variant="card" className="h-52" />
          <Skeleton variant="card" className="h-64" />
          <Skeleton variant="card" className="h-48" />
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
      <NavBar />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Academic Student ID Card Header (no banner/text overlap) */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="h-28 bg-gradient-to-r from-diu-navy via-diu-navy-dark to-diu-emerald relative">
            <div className="absolute top-4 right-5 hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-white text-xs font-semibold tracking-wider uppercase">
              DIU Student Portal
            </div>
          </div>

          <div className="px-6 pb-6">
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 mb-4">
              <div className="relative w-24 h-24 shrink-0">
                {avatarSrc ? (
                  <img
                    src={avatarSrc}
                    alt={personalInfo.fullName || "Student"}
                    onError={() => setImgError(true)}
                    className="w-24 h-24 rounded-2xl object-cover border-4 border-white dark:border-[#131C2E] shadow-md bg-white"
                  />
                ) : (
                  <div className="w-24 h-24 rounded-2xl border-4 border-white dark:border-[#131C2E] shadow-md bg-diu-navy text-white font-serif text-3xl font-bold flex items-center justify-center">
                    {initials}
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

              <div className="flex flex-wrap gap-2">
                {selectedFile && !editMode && (
                  <>
                    <button
                      type="button"
                      onClick={savePhotoOnly}
                      disabled={savingPhoto}
                      className="px-4 py-2 rounded-lg bg-diu-emerald hover:bg-diu-emerald-dark text-white text-sm font-semibold transition disabled:opacity-50"
                    >
                      {savingPhoto ? "Uploading..." : "Save Photo"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-semibold"
                    >
                      Cancel
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-sm font-semibold transition"
                >
                  <FiLogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>

            <div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-diu-navy dark:text-white">
                {personalInfo.fullName || "DIU Student"}
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                {personalInfo.email}
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                {personalInfo.studentId && (
                  <span className="px-2.5 py-1 rounded-md bg-diu-navy/10 dark:bg-slate-800 text-diu-navy dark:text-slate-200 text-xs font-semibold tabular-nums">
                    ID: {personalInfo.studentId}
                  </span>
                )}
                {personalInfo.department && (
                  <span className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 text-xs font-semibold">
                    Dept: {personalInfo.department}
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-md bg-amber-50 dark:bg-amber-900/25 text-amber-800 dark:text-amber-300 text-xs font-semibold tabular-nums">
                  {registeredEventsList.length} Events · {joinedClubs.length} Clubs
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Personal Info Card */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white">
                Academic &amp; Personal Information
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Keep your contact details and bio up to date
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditMode((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-diu-navy/10 hover:bg-diu-navy/15 dark:bg-slate-800 dark:hover:bg-slate-700 text-diu-navy dark:text-slate-200 text-sm font-semibold transition"
            >
              {editMode ? (
                <>
                  <FiX className="w-4 h-4" /> Cancel
                </>
              ) : (
                <>
                  <FiEdit2 className="w-3.5 h-3.5" /> Edit
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { key: "fullName", label: "Full Name", editable: true },
              { key: "email", label: "University Email", editable: false },
              { key: "phone", label: "Phone Number", editable: true },
              { key: "studentId", label: "Student ID", editable: false },
            ].map(({ key, label, editable }) => (
              <div className="flex flex-col" key={key}>
                <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  {label}
                </label>
                <input
                  type={key === "email" ? "email" : "text"}
                  name={key}
                  value={personalInfo[key]}
                  onChange={handlePersonalChange}
                  disabled={!editMode || !editable}
                  className={`px-3.5 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald transition ${
                    editMode && editable
                      ? "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white"
                      : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                />
              </div>
            ))}

            <div className="flex flex-col sm:col-span-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Department
              </label>
              <select
                name="department"
                value={personalInfo.department}
                onChange={handlePersonalChange}
                disabled={!editMode}
                className={`px-3.5 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald transition ${
                  editMode
                    ? "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white"
                    : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                <option value="">-- Select Department --</option>
                {personalInfo.department &&
                  !DEPARTMENTS.includes(personalInfo.department) && (
                    <option value={personalInfo.department}>
                      {personalInfo.department}
                    </option>
                  )}
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col sm:col-span-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                Short Bio
              </label>
              <textarea
                name="bio"
                rows={3}
                value={personalInfo.bio}
                onChange={handlePersonalChange}
                disabled={!editMode}
                placeholder="Share your academic interests or club roles..."
                className={`px-3.5 py-2.5 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald transition resize-none ${
                  editMode
                    ? "bg-white dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white"
                    : "bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              />
            </div>
          </div>

          {editMode && (
            <div className="flex justify-end mt-5">
              <button
                type="button"
                onClick={savePersonalInfo}
                disabled={savingInfo}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-diu-emerald hover:bg-diu-emerald-dark text-white rounded-xl text-sm font-semibold transition disabled:opacity-50"
              >
                <FaSave className="w-4 h-4" />
                {savingInfo ? "Saving..." : "Save Changes"}
              </button>
            </div>
          )}
        </section>

        {/* Registered Events */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white">
              My Event Requests &amp; Registrations
            </h2>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
              {registeredEventsList.length} total
            </span>
          </div>

          {registeredEventsList.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {registeredEventsList.map((event) => (
                <div
                  key={event.id}
                  onClick={() => navigate(`/event/${event.id}`)}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-diu-emerald/60 transition cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <h3 className="font-semibold text-diu-navy dark:text-white truncate">
                      {event.title}
                    </h3>
                    <span
                      className={`inline-block mt-1 text-[11px] font-semibold capitalize ${
                        event.registrationStatus === "approved"
                          ? "text-emerald-700 dark:text-emerald-300"
                          : event.registrationStatus === "rejected"
                          ? "text-red-600 dark:text-red-300"
                          : "text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      {event.registrationStatus}
                    </span>
                    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 mt-1">
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <FiCalendar className="w-3.5 h-3.5 text-diu-gold shrink-0" />
                        {formatDateTime(event.startingTime) || "Date TBD"}
                      </p>
                      {event.location && (
                        <p className="flex items-center gap-1.5 truncate">
                          <FiMapPin className="w-3.5 h-3.5 text-diu-emerald shrink-0" />
                          <span className="truncate">{event.location}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <FiArrowRight className="w-4 h-4 text-diu-navy dark:text-emerald-400 shrink-0" />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                You haven&apos;t registered for any events yet.
              </p>
              <button
                type="button"
                onClick={() => navigate("/student-explore")}
                className="text-sm font-semibold text-diu-emerald dark:text-emerald-400 hover:underline self-start sm:self-auto"
              >
                Browse upcoming events →
              </button>
            </div>
          )}
        </section>

        {/* Joined & Pending Clubs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6">
            <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white mb-4">
              Joined Clubs
            </h2>
            {joinedClubs.length > 0 ? (
              <div className="flex flex-wrap gap-2.5">
                {joinedClubs.map((club) => (
                  <button
                    type="button"
                    key={club.id}
                    onClick={() => navigate(`/club/${club.id}`)}
                    className="px-3.5 py-2 bg-emerald-50 dark:bg-emerald-900/30 border border-emerald-200 dark:border-emerald-800 text-diu-emerald dark:text-emerald-300 rounded-xl text-sm font-semibold hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition"
                  >
                    {club.name}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No joined clubs yet.
                </p>
                <button
                  type="button"
                  onClick={() => navigate("/student-explore")}
                  className="text-xs font-semibold text-diu-emerald dark:text-emerald-400 hover:underline"
                >
                  Explore clubs →
                </button>
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6">
            <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white mb-4">
              Pending Club Requests
            </h2>
            {pendingClubs.length > 0 ? (
              <div className="flex flex-wrap gap-2.5">
                {pendingClubs.map((club) => (
                  <button
                    type="button"
                    key={club.id}
                    onClick={() => navigate(`/club/${club.id}`)}
                    className="px-3.5 py-2 bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 rounded-xl text-sm font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
                  >
                    {club.name} · Pending
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No pending requests.
              </p>
            )}
          </section>
        </div>

        {/* Security / Change Password Card */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6">
          <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white mb-2">
            Account Security
          </h2>
          {hasPasswordProvider ? (
            <>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                Update your campus portal password
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  type="password"
                  name="oldPassword"
                  value={passwordInfo.oldPassword}
                  onChange={handlePasswordChange}
                  placeholder="Current Password"
                  className="p-3 border border-slate-300 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <input
                  type="password"
                  name="newPassword"
                  value={passwordInfo.newPassword}
                  onChange={handlePasswordChange}
                  placeholder="New Password"
                  className="p-3 border border-slate-300 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <input
                  type="password"
                  name="confirmPassword"
                  value={passwordInfo.confirmPassword}
                  onChange={handlePasswordChange}
                  placeholder="Confirm Password"
                  className="p-3 border border-slate-300 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end mt-4">
                <button
                  type="button"
                  onClick={changePassword}
                  className="px-5 py-2.5 bg-diu-navy hover:bg-diu-navy-dark dark:bg-diu-emerald dark:hover:bg-diu-emerald-dark text-white rounded-xl text-sm font-semibold transition"
                >
                  Update Password
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
                You signed in with Google. Add a password below if you also want to log in using your email and password.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="password"
                  name="newPassword"
                  value={passwordInfo.newPassword}
                  onChange={handlePasswordChange}
                  placeholder="New Password (min 8 chars)"
                  className="p-3 border border-slate-300 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
                <input
                  type="password"
                  name="confirmPassword"
                  value={passwordInfo.confirmPassword}
                  onChange={handlePasswordChange}
                  placeholder="Confirm Password"
                  className="p-3 border border-slate-300 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex justify-end mt-4">
                <button
                  type="button"
                  onClick={addLoginPassword}
                  className="px-5 py-2.5 bg-diu-emerald hover:bg-diu-emerald-dark text-white rounded-xl text-sm font-semibold transition"
                >
                  Add Login Password
                </button>
              </div>
            </>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
