import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { Navigation, Pagination, Autoplay } from "swiper/modules";
import {
  collection,
  getDocs,
  query,
  where,
  doc,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { FiCalendar, FiHeart, FiMapPin } from "react-icons/fi";
import { db } from "../../lib/firebase";
import { useAuth } from "../../hooks/useAuth";
import Skeleton from "../atoms/Skeleton";
import { formatDateTime, isEventApproved } from "../../utils";

export default function TopEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchTopEvents() {
      setLoading(true);
      try {
        const eventRef = query(
          collection(db, "events"),
          where("approved", "==", true)
        );
        const eventSnapshot = await getDocs(eventRef);
        const topEvents = eventSnapshot.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter(isEventApproved)
          .sort(
            (a, b) =>
              Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)) ||
              (b.reactCount || 0) - (a.reactCount || 0)
          )
          .slice(0, 5);
        setEvents(topEvents);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    fetchTopEvents();
  }, []);

  const handleLikeToggle = async (e, eventId, liked, reactCount = 0) => {
    e.stopPropagation();
    if (!user) return;
    const currentCount = reactCount || 0;
    const eventRef = doc(db, "events", eventId);
    try {
      if (liked) {
        await updateDoc(eventRef, {
          lovedUsers: arrayRemove(user.uid),
          reactCount: currentCount > 0 ? currentCount - 1 : 0,
        });
      } else {
        await updateDoc(eventRef, {
          lovedUsers: arrayUnion(user.uid),
          reactCount: currentCount + 1,
        });
      }

      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === eventId
            ? {
                ...ev,
                reactCount: liked
                  ? Math.max((ev.reactCount || 0) - 1, 0)
                  : (ev.reactCount || 0) + 1,
                lovedUsers: liked
                  ? (ev.lovedUsers || []).filter((uid) => uid !== user.uid)
                  : [...(ev.lovedUsers || []), user.uid],
              }
            : ev
        )
      );
    } catch (error) {
      console.error("Error updating like:", error);
    }
  };

  if (loading) {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Skeleton variant="line" className="w-48 h-7 mb-6" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton variant="card" />
          <Skeleton variant="card" />
          <Skeleton variant="card" />
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-6 gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
            Student Favorites
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-diu-navy dark:text-white">
            Featured Campus Events
          </h2>
        </div>
      </div>

      {events.length === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-slate-500 dark:text-slate-400">
          No featured campus events published yet. Check back soon!
        </div>
      ) : (
        <Swiper
          modules={[Navigation, Pagination, Autoplay]}
          spaceBetween={24}
          pagination={{ clickable: true }}
          autoplay={{ delay: 4500 }}
          loop={events.length >= 2}
          breakpoints={{
            320: { slidesPerView: 1 },
            768: { slidesPerView: 2 },
            1024: { slidesPerView: 3 },
          }}
          className="diu-swiper pb-10"
        >
          {events.map((event) => {
            const isLiked = event.lovedUsers?.includes(user?.uid);
            return (
              <SwiperSlide key={event.id} className="h-auto">
                <div
                  onClick={() => navigate(`/event/${event.id}`)}
                  className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm hover:shadow-md hover:border-diu-navy/30 dark:hover:border-diu-emerald/40 transition-all duration-200 h-full flex flex-col cursor-pointer"
                >
                  <div className="relative aspect-video w-full bg-gradient-to-br from-diu-navy to-diu-emerald overflow-hidden">
                    {event.imageUrl ? (
                      <img
                        src={event.imageUrl}
                        alt={event.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-white/85 gap-2">
                        <FiCalendar className="w-8 h-8 opacity-80" />
                        <span className="text-xs font-semibold uppercase tracking-widest opacity-90">
                          DIU Campus Event
                        </span>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) =>
                        handleLikeToggle(e, event.id, isLiked, event.reactCount)
                      }
                      aria-label={isLiked ? "Unlike event" : "Like event"}
                      className={`absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md shadow-sm transition ${
                        isLiked
                          ? "bg-red-600 text-white"
                          : "bg-slate-900/70 text-white hover:bg-red-600"
                      }`}
                    >
                      <FiHeart className={`w-3.5 h-3.5 ${isLiked ? "fill-current" : ""}`} />
                      <span className="tabular-nums">{event.reactCount || 0}</span>
                    </button>
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <h3 className="font-serif text-lg font-bold text-diu-navy dark:text-white line-clamp-2 mb-2">
                      {event.title}
                    </h3>

                    <div className="mt-auto space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-2">
                      {event.location && (
                        <p className="flex items-center gap-2 truncate">
                          <FiMapPin className="w-3.5 h-3.5 text-diu-emerald shrink-0" />
                          <span className="truncate">{event.location}</span>
                        </p>
                      )}
                      <p className="flex items-center gap-2">
                        <FiCalendar className="w-3.5 h-3.5 text-diu-gold shrink-0" />
                        <span className="tabular-nums">
                          {formatDateTime(event.startingTime) || "Date TBD"}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              </SwiperSlide>
            );
          })}
        </Swiper>
      )}
    </section>
  );
}
