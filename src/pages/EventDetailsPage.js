import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  doc,
  getDoc,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { FaCheck, FaTimes, FaUserPlus } from "react-icons/fa";
import {
  FiArrowLeft,
  FiCalendar,
  FiClock,
  FiHeart,
  FiMapPin,
  FiUsers,
  FiShield,
} from "react-icons/fi";
import { db } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import NavBar from "../components/molecules/NavBar";
import Footer from "../components/organisms/Footer";
import Skeleton from "../components/atoms/Skeleton";
import { formatDateTime } from "../utils";
import {
  registerForEvent,
  unregisterFromEvent,
} from "../services/eventRegistration";

export default function EventDetailsPage() {
  const { user } = useAuth();
  const addToast = useToast();
  const navigate = useNavigate();
  const { eventId } = useParams();

  const [eventData, setEventData] = useState(null);
  const [organizerName, setOrganizerName] = useState("");
  const [organizerClubId, setOrganizerClubId] = useState("");
  const [registrationStatus, setRegistrationStatus] = useState("none");
  const [interestedCount, setInterestedCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const eventRef = doc(db, "events", eventId);
        const eventSnap = await getDoc(eventRef);
        if (eventSnap.exists()) {
          const data = eventSnap.data();
          setEventData(data);
          setInterestedCount(data.interestedUsers?.length || 0);
          setLiked(data.lovedUsers?.includes(user?.uid) || false);
          setLikeCount(data.reactCount || 0);

          if (user?.uid) {
            const registrationSnap = await getDoc(
              doc(db, "events", eventId, "registrations", user.uid)
            );
            setRegistrationStatus(
              registrationSnap.exists()
                ? registrationSnap.data().status || "pending"
                : data.interestedUsers?.includes(user.uid)
                ? "pending"
                : "none"
            );
          } else {
            setRegistrationStatus("none");
          }

          if (data.clubId === "diu-academic-calendar") {
            setOrganizerName("DIU Academic Office");
          } else if (data.clubId === "diu-official-events") {
            setOrganizerName("Daffodil International University");
          } else if (data.clubId === "diu-students-hub") {
            setOrganizerName("DIU Student Hub");
          } else if (data.clubId) {
            try {
              const clubSnap = await getDoc(doc(db, "users", data.clubId));
              if (clubSnap.exists()) {
                const clubInfo = clubSnap.data();
                setOrganizerName(clubInfo.name || "DIU Campus Society");
                if (clubInfo.role === "club") {
                  setOrganizerClubId(clubSnap.id);
                }
              }
            } catch {
              setOrganizerName("Daffodil International University");
            }
          }
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [eventId, user?.uid]);

  const handleJoinToggle = async () => {
    if (!user) return;
    if (registrationStatus === "rejected") {
      addToast("This event registration request was rejected.", "error");
      return;
    }

    try {
      if (registrationStatus === "pending" || registrationStatus === "approved") {
        await unregisterFromEvent(eventId, user);
        setInterestedCount((prev) => Math.max(prev - 1, 0));
        setRegistrationStatus("none");
        addToast(
          registrationStatus === "pending"
            ? "You cancelled your event request."
            : "You have unregistered from this event.",
          "info"
        );
      } else {
        await registerForEvent(eventId, user);
        setInterestedCount((prev) => prev + 1);
        setRegistrationStatus("pending");
        addToast("Your request was sent to the club for approval.", "success");
      }
    } catch (error) {
      console.error("Error updating join status:", error);
      addToast("Could not update registration status.", "error");
    }
  };

  const handleLikeToggle = async () => {
    if (!user) return;
    const eventRef = doc(db, "events", eventId);
    try {
      if (liked) {
        await updateDoc(eventRef, {
          lovedUsers: arrayRemove(user.uid),
          reactCount: likeCount > 0 ? likeCount - 1 : 0,
        });
        setLikeCount((prev) => (prev > 0 ? prev - 1 : 0));
      } else {
        await updateDoc(eventRef, {
          lovedUsers: arrayUnion(user.uid),
          reactCount: likeCount + 1,
        });
        setLikeCount((prev) => prev + 1);
      }
      setLiked(!liked);
    } catch (error) {
      console.error("Error updating like status:", error);
      addToast("Could not update reaction.", "error");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
        <NavBar />
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <Skeleton variant="line" className="w-36 h-6" />
          <Skeleton variant="card" className="h-72 sm:h-96" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Skeleton variant="card" className="lg:col-span-2 h-56" />
            <Skeleton variant="card" className="h-56" />
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!eventData) {
    return (
      <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
        <NavBar />
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-16 text-center">
          <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-10">
            <h1 className="font-serif text-2xl font-bold text-diu-navy dark:text-white mb-2">
              Event Not Found
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
              This event may have been removed or is not accessible.
            </p>
            <button
              type="button"
              onClick={() => navigate("/student-explore")}
              className="px-5 py-2.5 rounded-lg bg-diu-navy text-white text-sm font-semibold hover:bg-diu-navy-dark transition"
            >
              Back to Explore
            </button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
      <NavBar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Breadcrumb */}
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-diu-navy dark:hover:text-white mb-5 transition"
        >
          <FiArrowLeft className="w-4 h-4" />
          Back
        </button>

        {/* Event Banner */}
        <div className="relative w-full h-64 sm:h-80 lg:h-[400px] rounded-2xl overflow-hidden shadow-sm border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-diu-navy to-diu-emerald">
          {eventData.imageUrl ? (
            <img
              src={eventData.imageUrl}
              alt={eventData.title}
              className="object-cover object-center w-full h-full"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-white/80 gap-2">
              <FiCalendar className="w-12 h-12 opacity-80" />
              <span className="text-xs font-semibold uppercase tracking-widest opacity-90">
                Daffodil International University · Campus Event
              </span>
            </div>
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />

          <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2.5">
                {organizerName && (
                  organizerClubId ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/club/${organizerClubId}`)}
                      className="px-3 py-1 rounded-full bg-diu-emerald hover:bg-diu-emerald-dark text-white text-xs font-semibold transition"
                    >
                      {organizerName} →
                    </button>
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-diu-emerald text-white text-xs font-semibold">
                      {organizerName}
                    </span>
                  )
                )}
                {eventData.restricted && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/90 text-white text-xs font-semibold">
                    <FiShield className="w-3 h-3" /> Restricted Event
                  </span>
                )}
              </div>
              <h1 className="font-serif text-2xl sm:text-4xl font-bold text-white leading-tight">
                {eventData.title}
              </h1>
            </div>

            <button
              type="button"
              onClick={handleLikeToggle}
              className={`self-start sm:self-end inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold backdrop-blur-md shadow-sm transition ${
                liked
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : "bg-slate-900/70 text-white hover:bg-red-600 border border-white/20"
              }`}
            >
              <FiHeart className={`w-4 h-4 ${liked ? "fill-current" : ""}`} />
              <span className="tabular-nums">{likeCount}</span>
            </button>
          </div>
        </div>

        {/* Two-Column Academic Details + Sticky RSVP Card */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
          <div className="lg:col-span-2 bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-diu-navy dark:text-white mb-4">
              About This Event
            </h2>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {eventData.description || "No detailed description provided for this event."}
            </p>
          </div>

          <aside className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm h-fit lg:sticky lg:top-24 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
                Schedule &amp; Registration
              </p>
              <h3 className="font-serif text-lg font-bold text-diu-navy dark:text-white mt-0.5">
                Event Summary
              </h3>
            </div>

            <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 border-y border-slate-100 dark:border-slate-800 py-4">
              <div className="flex items-start gap-3">
                <FiMapPin className="w-4 h-4 text-diu-emerald mt-0.5 shrink-0" />
                <div>
                  <span className="block text-xs font-semibold text-slate-400 uppercase">
                    Venue
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {eventData.location || "Campus Venue TBD"}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FiCalendar className="w-4 h-4 text-diu-gold mt-0.5 shrink-0" />
                <div>
                  <span className="block text-xs font-semibold text-slate-400 uppercase">
                    Starts
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-100 tabular-nums">
                    {formatDateTime(eventData.startingTime) || "TBD"}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FiClock className="w-4 h-4 text-diu-navy dark:text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <span className="block text-xs font-semibold text-slate-400 uppercase">
                    Ends
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-100 tabular-nums">
                    {formatDateTime(eventData.endTime) || "TBD"}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <FiUsers className="w-4 h-4 text-diu-emerald mt-0.5 shrink-0" />
                <div>
                  <span className="block text-xs font-semibold text-slate-400 uppercase">
                    Total Event Requests
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-100 tabular-nums">
                    {interestedCount} {interestedCount === 1 ? "student" : "students"}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={registrationStatus === "rejected"}
              onClick={handleJoinToggle}
              className={`w-full flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl font-semibold text-sm transition disabled:opacity-70 disabled:cursor-not-allowed ${
                registrationStatus === "pending" ||
                registrationStatus === "approved"
                  ? "bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/30 dark:hover:text-red-300"
                  : "bg-diu-emerald hover:bg-diu-emerald-dark text-white shadow-sm"
              }`}
            >
              {registrationStatus === "pending" ? (
                <>
                  <FaCheck className="w-4 h-4" /> Request Pending (Click to Cancel)
                </>
              ) : registrationStatus === "approved" ? (
                <>
                  <FaCheck className="w-4 h-4" /> Registered (Click to Leave)
                </>
              ) : registrationStatus === "rejected" ? (
                <>
                  <FaTimes className="w-4 h-4" /> Request Rejected
                </>
              ) : (
                <>
                  <FaUserPlus className="w-4 h-4" /> Request to Join Event
                </>
              )}
            </button>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
