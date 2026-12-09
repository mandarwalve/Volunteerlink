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

function VolunteerDashboard() {
  const [events, setEvents] = useState<Event[]>([]);
  const [registeredIds, setRegisteredIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState<string | null>(null);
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

    const { data: registrations, error: registrationError } = await supabase
      .from("registrations")
      .select("event_id")
      .eq("volunteer_id", userData.user.id)
      .eq("status", "registered");

    if (registrationError) {
      setMessage(registrationError.message);
    }

    setEvents(data || []);
    setRegisteredIds(
      registrations?.map((registration) => registration.event_id) || [],
    );
    setLoading(false);
  }

  useEffect(() => {
    loadEvents();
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

    const { error } = await supabase.from("registrations").insert({
      event_id: eventId,
      volunteer_id: userData.user.id,
      status: "registered",
    });

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("You have successfully registered!");
      await loadEvents();
    }

    setRegistering(null);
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
              const isRegistered = registeredIds.includes(event.id);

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
                      Capacity: {event.capacity ?? "Not specified"}
                    </span>
                  </div>

                  <button
                    className="volunteer-register-button"
                    disabled={isRegistered || registering === event.id}
                    onClick={() => handleRegister(event.id)}
                  >
                    {isRegistered
                      ? "Already registered"
                      : registering === event.id
                        ? "Registering..."
                        : "Register now"}
                  </button>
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
