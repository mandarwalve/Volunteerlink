import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import { CalendarDays, MapPin, Users, Clock3, Search } from "lucide-react";

type Event = {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  capacity: number | null;
};

type UserRegistration = {
  id: string;
  event_id: string;
  status: "registered" | "cancelled";
};

type EventCount = {
  event_id: string;
  registered_count: number;
};

function VolunteerDashboard() {
  const [events, setEvents] = useState<Event[]>([]);
  const [registrations, setRegistrations] = useState<UserRegistration[]>([]);
  const [registrationCounts, setRegistrationCounts] = useState<
    Record<string, number>
  >({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function loadEvents() {
    setLoading(true);

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setMessage("Please sign in to view events.");
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("events")
      .select(
        "id, title, description, location, event_date, start_time, end_time, capacity",
      )
      .eq("status", "published")
      .order("event_date", { ascending: true });

    if (error) {
      setMessage(error.message);
      setLoading(false);
      return;
    }

    const loadedEvents = (data || []) as Event[];
    const eventIds = loadedEvents.map((event) => event.id);
    const countsMap: Record<string, number> = {};

    if (eventIds.length > 0) {
      const { data: countData, error: countError } = await supabase.rpc(
        "get_event_registration_counts",
        { event_ids: eventIds },
      );

      if (countError) {
        setMessage(countError.message);
      } else {
        for (const row of (countData ?? []) as EventCount[]) {
          countsMap[row.event_id] = Number(row.registered_count);
        }
      }
    }

    const { data: registrationData, error: registrationError } = await supabase
      .from("registrations")
      .select("id, event_id, status")
      .eq("volunteer_id", userData.user.id);

    if (registrationError) {
      setMessage(registrationError.message);
    }

    setEvents(loadedEvents);
    setRegistrationCounts(countsMap);
    setRegistrations((registrationData ?? []) as UserRegistration[]);
    setLoading(false);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadEvents();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, []);

  async function handleRegister(eventId: string) {
    setRegistering(eventId);
    setMessage("");

    const { data: userData } = await supabase.auth.getUser();

    if (!userData.user) {
      setMessage("Please sign in first.");
      setRegistering(null);
      return;
    }

    const existingCancelled = registrations.find(
      (r) => r.event_id === eventId && r.status === "cancelled",
    );

    const { error } = existingCancelled
      ? await supabase
          .from("registrations")
          .update({ status: "registered" })
          .eq("id", existingCancelled.id)
      : await supabase.from("registrations").insert({
          event_id: eventId,
          volunteer_id: userData.user.id,
          status: "registered",
        });

    if (error) {
      setMessage(error.message);
      await loadEvents();
    } else {
      setMessage("You have successfully registered!");
      await loadEvents();
    }

    setRegistering(null);
  }

  async function handleCancel(registrationId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to cancel your registration?",
    );

    if (!confirmed) return;

    setCancelling(registrationId);
    setMessage("");

    const { error } = await supabase
      .from("registrations")
      .update({ status: "cancelled" })
      .eq("id", registrationId);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Registration cancelled.");
      await loadEvents();
    }

    setCancelling(null);
  }

  const filteredEvents = events.filter((event) =>
    `${event.title} ${event.location || ""}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  return (
    <main className="volunteer-page">
      <section className="volunteer-heading">
        <span className="eyebrow">MAKE A DIFFERENCE</span>
        <h1>Explore opportunities</h1>
        <p>Find meaningful events and contribute to your community.</p>

        <div className="volunteer-search">
          <Search size={19} />
          <input
            type="search"
            placeholder="Search events or locations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </section>

      <section className="volunteer-events">
        <h2>Available events</h2>

        {loading ? (
          <p>Loading events...</p>
        ) : filteredEvents.length === 0 ? (
          <div className="volunteer-empty">
            <CalendarDays size={32} />
            <h3>No events available yet</h3>
            <p>Check back soon for new volunteering opportunities.</p>
          </div>
        ) : (
          <div className="volunteer-event-grid">
            {filteredEvents.map((event) => {
              const activeRegistration = registrations.find(
                (r) => r.event_id === event.id && r.status === "registered",
              );
              const isRegistered = Boolean(activeRegistration);
              const registeredCount = registrationCounts[event.id] ?? 0;
              const spotsLeft =
                event.capacity !== null
                  ? Math.max(0, event.capacity - registeredCount)
                  : null;
              const isFull =
                event.capacity !== null && registeredCount >= event.capacity;

              return (
                <article className="volunteer-event-card" key={event.id}>
                  <h3>{event.title}</h3>
                  <p>{event.description || "No description available."}</p>

                  <div className="volunteer-event-details">
                    <span>
                      <CalendarDays size={16} />
                      {new Date(event.event_date).toLocaleDateString()}
                    </span>

                    <span>
                      <MapPin size={16} />
                      {event.location || "Location not specified"}
                    </span>

                    <span>
                      <Clock3 size={16} />
                      {event.start_time || "Time not specified"}
                    </span>

                    <span>
                      <Users size={16} />
                      {spotsLeft === null
                        ? "Capacity: Not specified"
                        : spotsLeft === 0
                          ? `Event full (${event.capacity} max)`
                          : `${spotsLeft} of ${event.capacity} spots left`}
                    </span>
                  </div>

                  {isRegistered && activeRegistration ? (
                    <button
                      type="button"
                      className="settings-cancel-button"
                      disabled={cancelling === activeRegistration.id}
                      onClick={() => handleCancel(activeRegistration.id)}
                    >
                      {cancelling === activeRegistration.id
                        ? "Cancelling..."
                        : "Cancel registration"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="volunteer-register-button"
                      disabled={isFull || registering === event.id}
                      onClick={() => handleRegister(event.id)}
                    >
                      {isFull
                        ? "Event full"
                        : registering === event.id
                          ? "Registering..."
                          : "Register now"}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {message && <p className="volunteer-message">{message}</p>}
    </main>
  );
}

export default VolunteerDashboard;
