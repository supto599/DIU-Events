import { useEffect, useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { db } from "../lib/firebase";
import { doc, getDoc } from "firebase/firestore";
import { Navigate } from "react-router-dom";

const getHomePathForRole = (role) => {
  if (role === "admin") return "/admin-dashboard";
  if (role === "club") return "/club-dashboard";
  return "/home";
};

export default function ProtectedRoute({
  children,
  forRegister = false,
  forOnboarding = false,
  requiredRole,
}) {
  const { user, loading: authLoading } = useAuth();
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [redirectTo, setRedirectTo] = useState("/home");

  useEffect(() => {
    let active = true;
    const checkAccess = async () => {
      if (!user) {
        if (active) {
          setAllowed(forRegister);
          setCheckingAccess(false);
        }
        return;
      }

      try {
        const docRef = doc(db, "users", user.uid);
        const docSnapshot = await getDoc(docRef);
        const userRole = docSnapshot.exists() ? docSnapshot.data().role : null;

        if (!active) return;

        if (forRegister || forOnboarding) {
          if (docSnapshot.exists()) {
            setAllowed(false);
            setRedirectTo(getHomePathForRole(userRole));
          } else {
            setAllowed(true);
          }
        } else {
          if (!docSnapshot.exists()) {
            setAllowed(false);
            const hasPasswordProvider = user.providerData?.some(
              (p) => p.providerId === "password"
            );
            setRedirectTo(hasPasswordProvider ? "/register" : "/complete-profile");
          } else if (requiredRole) {
            const isRoleAllowed = userRole === requiredRole;
            setAllowed(isRoleAllowed);
            if (!isRoleAllowed) {
              setRedirectTo(getHomePathForRole(userRole));
            }
          } else {
            setAllowed(true);
          }
        }
      } catch (error) {
        console.error("Error checking access:", error);
        if (active) {
          setAllowed(false);
          setRedirectTo("/login");
        }
      } finally {
        if (active) {
          setCheckingAccess(false);
        }
      }
    };

    checkAccess();
    return () => {
      active = false;
    };
  }, [user, forRegister, forOnboarding, requiredRole]);

  if (authLoading || (user && checkingAccess)) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-diu-paper dark:bg-[#0B1220] px-4">
        <div className="w-12 h-12 rounded-full border-4 border-diu-navy/20 border-t-diu-emerald animate-spin mb-4" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300 tracking-wide">
          Verifying DIU campus access...
        </p>
      </div>
    );
  }
  if (!user) return forRegister ? children : <Navigate to="/login" replace />;
  if (!allowed) return <Navigate to={redirectTo} replace />;

  return children;
}
