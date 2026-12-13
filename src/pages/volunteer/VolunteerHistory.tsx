import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  MapPin,
  ArrowLeft,
  Award,
} from "lucide-react";
import { supabase } from "../../lib/supabase";

type RegistrationRow = {
  id: string;
  event_id: string;
  status: "registered" | "cancelled";
  created_at: string;
};

type EventRow = {
  id: string;
  title: string;
  location: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  status: "draft" | "published" | "cancelled";
};

type AttendanceRow = {
  id: string;
  registration_id: string;
  hours: number;
  marked_at: string;
};

type HistoryItem = {
  registration: RegistrationRow;
  event: EventRow | null;
  attendance: AttendanceRow | null;
  category: "upcoming" | "completed" | "cancelled";
};

type FilterTab = "all" | "upcoming" | "completed" | "cancelled";

async function fetchVolunteerHistory() {
  const { data: userData } = await supabase.auth.getUser();

  if (!userData.user) {
    return {
      items: [] as HistoryItem[],
      totalHours: 0,
      errorMessage: "Please sign in to view your participation history.",
    };
  }

  const { data: regData, error: regError } = await supabase
    .from("registrations")
    .select("id, event_id, status, created_at")
    .eq("volunteer_id", userData.user.id)
    .order("created_at", { ascending: false });

  if (regError) {
    return {
      items: [] as HistoryItem[],
      totalHours: 0,
      errorMessage: regError.message,
    };
  }

  const registrations = (regData ?? []) as RegistrationRow[];

  if (registrations.length === 0) {
    return {
      items: [] as HistoryItem[],
      totalHours: 0,
      errorMessage: "",
    };
  }

  const eventIds = [...new Set(registrations.map((r) => r.event_id))];
  const registrationIds = registrations.map((r) => r.id);

  const { data: eventData, error: eventError } = await supabase
    .from("events")
    .select("id, title, location, event_date, start_time, end_time, status")
    .in("id", eventIds);

  if (eventError) {
    return {
      items: [] as HistoryItem[],
      totalHours: 0,
      errorMessage: eventError.message,
    };
  }

  const { data: attendanceData, error: attendanceError } = await supabase
    .from("attendance")
    .select("id, registration_id, hours, marked_at")
    .in("registration_id", registrationIds);

  const eventMap = new Map<string, EventRow>();
  for (const ev of (eventData ?? []) as EventRow[]) {
    eventMap.set(ev.id, ev);
  }

  const attendanceMap = new Map<string, AttendanceRow>();
  let totalHours = 0;

  if (!attendanceError) {
    for (const att of (attendanceData ?? []) as AttendanceRow[]) {
      attendanceMap.set(att.registration_id, att);
      totalHours += Number(att.hours);
    }
  }

  const today = new Date();
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  const items: HistoryItem[] = registrations.map((registration) => {
    const event = eventMap.get(registration.event_id) ?? null;
    const attendance = attendanceMap.get(registration.id) ?? null;

    let category: HistoryItem["category"] = "upcoming";
    if (registration.status === "cancelled" || event?.status === "cancelled") {
      category = "cancelled";
    } else if (attendance || (event && event.event_date < todayString)) {
      category = "completed";
    }

    return {
      registration,
      event,
      attendance,
      category,
    };
  });

  return {
    items,
    totalHours,
    errorMessage: attendanceError ? attendanceError.message : "",
  };
}

function VolunteerHistory() {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [totalHours, setTotalHours] = useState(0);
  const [filter, setFilter] = useState<FilterTab>("all");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;

    fetchVolunteerHistory().then((result) => {
      if (!active) return;
      if (result.errorMessage) {
        setMessage(result.errorMessage);
      }
      setItems(result.items);
      setTotalHours(result.totalHours);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  const attendedCount = items.filter((item) => item.attendance !== null).length;
  const upcomingCount = items.filter(
    (item) => item.category === "upcoming",
  ).length;

  const visibleItems =
    filter === "all" ? items : items.filter((item) => item.category === filter);

  return (
    <main className="volunteer-page organizer-dashboard">
      <section className="volunteer-heading">
        <span className="eyebrow">PARTICIPATION HISTORY</span>
        <h1>Your Volunteer Impact</h1>
        <p>Track your registered events, attendance, and verified hours.</p>
        <div style={{ marginTop: "14px" }}>
          <Link to="/" className="settings-cancel-button">
            <ArrowLeft size={16} />
            Back to Events
          </Link>
        </div>
      </section>

      <section className="organizer-stats">
        <article className="organizer-stat-card">
          <Award size={21} />
          <span>Total Verified Hours</span>
          <strong>{totalHours}</strong>
        </article>

        <article className="organizer-stat-card">
          <CheckCircle2 size={21} />
          <span>Events Attended</span>
          <strong>{attendedCount}</strong>
        </article>

        <article className="organizer-stat-card">
          <CalendarDays size={21} />
          <span>Upcoming Events</span>
          <strong>{upcomingCount}</strong>
        </article>
      </section>

      <section className="organizer-events-section">
        <div className="auth-tabs" style={{ maxWidth: "420px" }}>
          {(["all", "upcoming", "completed", "cancelled"] as FilterTab[]).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                className={filter === tab ? "active" : ""}
                onClick={() => setFilter(tab)}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ),
          )}
        </div>

        {message && (
          <p className="auth-message" role="status">
            {message}
          </p>
        )}

        {loading ? (
          <p>Loading your history...</p>
        ) : visibleItems.length === 0 ? (
          <div className="volunteer-empty">
            <CalendarDays size={32} />
            <h3>No events in this category</h3>
            <p>Register for events on your dashboard to build your history.</p>
          </div>
        ) : (
          <div className="organizer-event-list">
            {visibleItems.map(
              ({ registration, event, attendance, category }) => (
                <article className="organizer-event-card" key={registration.id}>
                  <div className="organizer-event-card-top">
                    <span
                      className={`event-status ${
                        category === "cancelled"
                          ? "status-cancelled"
                          : category === "completed"
                            ? "status-published"
                            : "status-draft"
                      }`}
                    >
                      {category}
                    </span>

                    {attendance && (
                      <span className="attendance-badge">
                        <CheckCircle2 size={14} />
                        Attended • {attendance.hours} hrs
                      </span>
                    )}
                  </div>

                  <h3>{event?.title || "Event details unavailable"}</h3>

                  {event && (
                    <div className="organizer-event-meta">
                      <span>
                        <CalendarDays size={15} />
                        {new Date(event.event_date).toLocaleDateString()}
                      </span>

                      <span>
                        <MapPin size={15} />
                        {event.location || "Location not specified"}
                      </span>

                      {event.start_time && (
                        <span>
                          <Clock3 size={15} />
                          {event.start_time.slice(0, 5)}
                          {event.end_time
                            ? ` – ${event.end_time.slice(0, 5)}`
                            : ""}
                        </span>
                      )}
                    </div>
                  )}

                  {category === "completed" && !attendance && (
                    <p style={{ color: "var(--muted)", fontSize: "13px" }}>
                      Attendance not yet marked by organizer.
                    </p>
                  )}
                </article>
              ),
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default VolunteerHistory;
