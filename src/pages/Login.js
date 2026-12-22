import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import { useToast } from "../hooks/useToast";
import NavBar from "../components/molecules/NavBar";
import { FaEye, FaEyeSlash, FaGoogle } from "react-icons/fa";
import { FiMail, FiLock } from "react-icons/fi";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [error, setError] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const navigate = useNavigate();
  const addToast = useToast();

  const getDestinationByRole = (role) => {
    if (role === "admin") return "/admin-dashboard";
    if (role === "club") return "/club-dashboard";
    return "/home";
  };

  // Handle Google Sign-In
  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError("");

    try {
      if (typeof setPersistence === "function") {
        await setPersistence(
          auth,
          rememberMe ? browserLocalPersistence : browserSessionPersistence
        );
      }
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      const userRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);

      if (!userSnap.exists()) {
        addToast("Welcome! Please complete your student profile.", "info", 3000);
        navigate("/complete-profile", { replace: true });
        return;
      }

      const userRole = userSnap.data()?.role || "student";
      await setDoc(
        userRef,
        { lastLogin: new Date().toISOString() },
        { merge: true }
      );

      addToast("Welcome back to DIU Events!", "success", 3000);
      setTimeout(() => navigate(getDestinationByRole(userRole)), 600);
    } catch (err) {
      console.error("Google sign-in error:", err);

      let errorMsg = "Google sign-in failed. Please try again.";
      if (err.code === "auth/popup-blocked") {
        errorMsg = "Popup was blocked. Please allow popups for this site.";
      } else if (err.code === "auth/popup-closed-by-user") {
        errorMsg = "Sign-in cancelled. Please try again.";
      }

      setError(errorMsg);
      addToast(errorMsg, "error", 5000);
    } finally {
      setLoading(false);
    }
  };

  // Handle Email/Password Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    if (!email || !email.includes("@") || !email.includes(".")) {
      setError("Please enter a valid email address.");
      addToast("Please enter a valid email address.", "error", 4000);
      setLoading(false);
      return;
    }

    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters.");
      addToast("Password must be at least 6 characters.", "error", 4000);
      setLoading(false);
      return;
    }

    try {
      if (typeof setPersistence === "function") {
        await setPersistence(
          auth,
          rememberMe ? browserLocalPersistence : browserSessionPersistence
        );
      }
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
      const user = userCredential.user;

      const userRef = doc(db, "users", user.uid);
      const userSnap = await getDoc(userRef);
      const userRole = userSnap.exists()
        ? userSnap.data()?.role || "student"
        : "student";
      await setDoc(
        userRef,
        { lastLogin: new Date().toISOString() },
        { merge: true }
      );

      addToast("Welcome back to DIU Events!", "success", 3000);
      setTimeout(() => navigate(getDestinationByRole(userRole)), 600);
    } catch (err) {
      console.error("Login error:", err);

      let errorMsg = "Login failed. Please check your credentials.";
      switch (err.code) {
        case "auth/user-not-found":
          errorMsg = "No account found with this email. Please register first.";
          break;
        case "auth/wrong-password":
          errorMsg = "Incorrect password. Please try again.";
          break;
        case "auth/invalid-email":
          errorMsg = "Invalid email format. Please enter a valid email.";
          break;
        case "auth/user-disabled":
          errorMsg = "This account has been disabled. Please contact support.";
          break;
        case "auth/too-many-requests":
          errorMsg = "Too many failed attempts. Please try again later.";
          break;
        default:
          errorMsg = "Login failed. Please try again.";
      }

      setError(errorMsg);
      addToast(errorMsg, "error", 5000);
    } finally {
      setLoading(false);
    }
  };

  const togglePassword = () => setShowPassword(!showPassword);

  const handleForgotPassword = async () => {
    const resetEmail = email.trim();
    if (!resetEmail) {
      addToast("Please enter your email address first.", "info", 3000);
      return;
    }

    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, resetEmail);
      addToast("Password reset link sent to your email!", "success", 3000);
    } catch (err) {
      console.error("Password reset error:", err);
      const errorMsg =
        "Unable to send a password reset email. Check the address and try again.";
      setError(errorMsg);
      addToast(errorMsg, "error", 5000);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div
      className="relative min-h-screen flex flex-col bg-cover bg-center"
      style={{ backgroundImage: `url(/assets/images/loginBackground.webp)` }}
    >
      <div className="absolute inset-0 bg-diu-navy/70 dark:bg-slate-950/80 backdrop-blur-[2px]" />

      <NavBar className="relative z-20" />

      <div className="relative z-10 flex-grow flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="bg-white/95 dark:bg-[#131C2E]/95 backdrop-blur-md shadow-xl rounded-2xl p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800">
            {/* DIU Crest & Header */}
            <div className="flex flex-col items-center mb-7 text-center">
              <div className="w-16 h-16 rounded-2xl bg-diu-navy/5 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-2.5 flex items-center justify-center mb-4">
                <img
                  src="/assets/images/lightLogo.svg"
                  alt="DIU Crest"
                  className="block dark:hidden w-full h-full object-contain"
                />
                <img
                  src="/assets/images/darkLogo.svg"
                  alt="DIU Crest"
                  className="hidden dark:block w-full h-full object-contain"
                />
              </div>
              <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
                Daffodil International University
              </p>
              <h1 className="font-serif text-3xl font-bold text-diu-navy dark:text-white mt-1">
                Welcome Back
              </h1>
              <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
                Sign in to access DIU Events &amp; Student Clubs
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl text-red-700 dark:text-red-300 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <FiMail className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full pl-10 pr-4 py-3 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-diu-emerald bg-slate-50 dark:bg-slate-800 dark:text-white text-sm"
                    placeholder="student@diu.edu.bd"
                    disabled={loading}
                    autoComplete="email"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                    <FiLock className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full pl-10 pr-11 py-3 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-diu-emerald bg-slate-50 dark:bg-slate-800 dark:text-white text-sm"
                    placeholder="Enter your password"
                    disabled={loading}
                    autoComplete="current-password"
                    minLength="6"
                  />
                  <button
                    type="button"
                    onClick={togglePassword}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-diu-navy dark:hover:text-white"
                    disabled={loading}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <FaEyeSlash className="h-4 w-4" />
                    ) : (
                      <FaEye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 text-diu-emerald rounded border-slate-300 dark:border-slate-600 focus:ring-diu-emerald"
                    disabled={loading}
                  />
                  <span className="ml-2 text-sm text-slate-600 dark:text-slate-300">
                    Remember me
                  </span>
                </label>
                <button
                  type="button"
                  onClick={handleForgotPassword}
                  className="text-sm font-semibold text-diu-navy dark:text-emerald-400 hover:underline disabled:opacity-50"
                  disabled={loading || resetLoading}
                >
                  {resetLoading ? "Sending..." : "Forgot password?"}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-diu-navy hover:bg-diu-navy-dark dark:bg-diu-emerald dark:hover:bg-diu-emerald-dark text-white font-semibold rounded-xl shadow-sm transition disabled:opacity-50"
              >
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-700" />
              </div>
              <div className="relative flex justify-center">
                <span className="px-3 text-xs uppercase tracking-wider text-slate-400 bg-white dark:bg-[#131C2E]">
                  or continue with
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-3 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl font-semibold text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition flex items-center justify-center gap-2.5 disabled:opacity-50"
            >
              <FaGoogle className="text-red-500" />
              <span>Sign in with Google</span>
            </button>

            <div className="mt-6 pt-4 text-center border-t border-slate-200 dark:border-slate-800">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Don&apos;t have an account?{" "}
                <Link
                  to="/register"
                  className="font-semibold text-diu-emerald dark:text-emerald-400 hover:underline"
                >
                  Create one now
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
