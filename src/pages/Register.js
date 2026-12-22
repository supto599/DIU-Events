import React, { useState, useEffect } from "react";
import { auth, db } from "../lib/firebase";
import {
  createUserWithEmailAndPassword,
  updateProfile,
  EmailAuthProvider,
  linkWithCredential,
  updatePassword,
  reauthenticateWithCredential,
} from "firebase/auth";
import {
  doc,
  setDoc,
  updateDoc,
  arrayUnion,
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { Link, useNavigate } from "react-router-dom";
import NavBar from "../components/molecules/NavBar";
import { useToast } from "../hooks/useToast";
import { DEPARTMENTS } from "../utils";

export default function Register() {
  const [notifications, setNotifications] = useState(true);
  const [selectedClubs, setSelectedClubs] = useState([]);
  const [photo, setPhoto] = useState(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [userEmail, setUserEmail] = useState(auth.currentUser?.email || "");
  const [loading, setLoading] = useState(false);
  const [clubs, setClubs] = useState([]);

  const navigate = useNavigate();
  const addToast = useToast();

  useEffect(() => {
    if (!photo) {
      setPhotoPreviewUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(photo);
    setPhotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    const fetchClubs = async () => {
      try {
        const clubsQuery = query(
          collection(db, "users"),
          where("role", "==", "club")
        );
        const clubsSnapshot = await getDocs(clubsQuery);
        const clubsData = clubsSnapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));
        setClubs(clubsData);
      } catch (error) {
        console.error("Error fetching clubs:", error);
      }
    };
    fetchClubs();
  }, []);

  const validatePassword = (pwd) => {
    const regex =
      /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;
    return regex.test(pwd);
  };

  const handleRegisterFormSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);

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

    setLoading(true);

    try {
      let uploadedPhotoURL = "";

      if (photo instanceof File) {
        const uploadData = new FormData();
        uploadData.append("file", photo);
        uploadData.append("upload_preset", "diu_profile");

        const cloudinaryResponse = await fetch(
          `https://api.cloudinary.com/v1_1/da4tktbus/image/upload`,
          { method: "POST", body: uploadData }
        );
        const data = await cloudinaryResponse.json();
        if (!cloudinaryResponse.ok || !data.secure_url) {
          throw new Error(
            data?.error?.message || "Failed to upload profile photo."
          );
        }
        uploadedPhotoURL = data.secure_url;
      }

      const fullName = formData.get("fullName");
      const studentId = formData.get("studentId");
      const phone = formData.get("phone");
      const department = formData.get("department");
      const email = userEmail.trim();
      let currentUser = auth.currentUser;

      if (!currentUser) {
        const userCredential = await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );
        currentUser = userCredential.user;
      } else {
        const hasPasswordProvider = currentUser.providerData.some(
          (p) => p.providerId === "password"
        );

        if (!hasPasswordProvider) {
          const credential = EmailAuthProvider.credential(email, password);
          await linkWithCredential(currentUser, credential);
        } else {
          try {
            const credential = EmailAuthProvider.credential(email, password);
            await reauthenticateWithCredential(currentUser, credential);
            await updatePassword(currentUser, password);
          } catch (err) {
            if (err.code === "auth/requires-recent-login") {
              addToast(
                "Please sign out and sign in again with Google to update your password.",
                "info",
                5000
              );
              setLoading(false);
              return;
            }
            throw err;
          }
        }
      }

      await updateProfile(currentUser, {
        displayName: fullName,
        photoURL: uploadedPhotoURL,
      });

      await setDoc(doc(db, "users", currentUser.uid), {
        fullName,
        studentId,
        phone,
        department,
        notifications,
        selectedClubs,
        photoURL: uploadedPhotoURL,
        email,
        role: "student",
        createdAt: new Date(),
      });

      if (selectedClubs.length > 0) {
        await Promise.all(
          selectedClubs.map((clubId) =>
            updateDoc(doc(db, "users", clubId), {
              memberRequests: arrayUnion(currentUser.uid),
            }).catch((err) => {
              console.warn("Could not send club request during signup:", err);
            })
          )
        );
      }

      addToast("Registration successful! Welcome to DIU Events.", "success");
      form.reset();
      setPhoto(null);
      setSelectedClubs([]);
      setPassword("");
      setConfirmPassword("");
      navigate("/home");
    } catch (error) {
      console.error("Registration error:", error);
      addToast(error.message || "Registration failed.", "error", 5000);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
      <NavBar />

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="bg-white dark:bg-[#131C2E] shadow-xl rounded-2xl p-6 sm:p-10 w-full max-w-2xl border border-slate-200 dark:border-slate-800">
          <div className="text-center mb-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
              Daffodil International University
            </p>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-diu-navy dark:text-white mt-1">
              Student Registration
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Create your academic profile to join campus events and societies
            </p>
          </div>

          <form
            className="space-y-5 text-slate-900 dark:text-white"
            onSubmit={handleRegisterFormSubmit}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  Full Name
                </label>
                <input
                  name="fullName"
                  type="text"
                  placeholder="Enter your name"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Email Address
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  readOnly={Boolean(auth.currentUser?.email)}
                  autoComplete="email"
                  placeholder="student@diu.edu.bd"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  Student ID
                </label>
                <input
                  name="studentId"
                  type="text"
                  placeholder="XXX-XX-XXXX"
                  pattern="\d{3}-\d{2}-\d{4}"
                  title="Format: xxx-xx-xxxx"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  Phone Number
                </label>
                <input
                  name="phone"
                  type="tel"
                  placeholder="01XXXXXXXXX"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  Department
                </label>
                <select
                  name="department"
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                  required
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
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  Profile Photo (Optional)
                </label>
                <div className="flex items-center gap-3">
                  {photoPreviewUrl ? (
                    <img
                      src={photoPreviewUrl}
                      alt="Preview"
                      className="w-12 h-12 rounded-xl object-cover border border-slate-300 dark:border-slate-600"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 flex items-center justify-center text-slate-400 text-sm">
                      📷
                    </div>
                  )}
                  <label className="cursor-pointer inline-flex items-center px-3.5 py-2 bg-diu-navy/10 hover:bg-diu-navy/15 dark:bg-slate-800 dark:hover:bg-slate-700 text-diu-navy dark:text-slate-200 text-xs font-semibold rounded-lg transition">
                    Choose Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  Confirm Password
                </label>
                <input
                  type="password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                  required
                />
              </div>
            </div>

            {clubs.length > 0 && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5">
                  Select Campus Clubs (Optional)
                </label>
                <select
                  onChange={(e) => {
                    const selected = e.target.value;
                    if (selected && !selectedClubs.includes(selected)) {
                      setSelectedClubs([...selectedClubs, selected]);
                    }
                  }}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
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

            <div className="flex items-center justify-between pt-1">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Enable Event Notifications
              </span>
              <button
                type="button"
                onClick={() => setNotifications(!notifications)}
                aria-label="Toggle Notifications"
                className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors duration-300 ${
                  notifications ? "bg-diu-emerald" : "bg-slate-300 dark:bg-slate-700"
                }`}
              >
                <div
                  className={`bg-white w-4 h-4 rounded-full shadow-sm transform transition-transform duration-300 ${
                    notifications ? "translate-x-6" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-diu-emerald hover:bg-diu-emerald-dark text-white font-semibold rounded-xl shadow-sm transition disabled:opacity-50"
            >
              {loading ? "Registering..." : "Complete Registration"}
            </button>
          </form>

          <div className="mt-6 pt-4 text-center border-t border-slate-200 dark:border-slate-800">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold text-diu-navy dark:text-emerald-400 hover:underline"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
