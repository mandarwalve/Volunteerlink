import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Building2,
  Mail,
  CalendarPlus,
  MapPin,
  Clock,
  Users,
  Pencil,
  Trash2,
  X,
  CalendarDays,
  CheckCircle2,
} from "lucide-react";

import { supabase } from "../../lib/supabase";
import type { Organization } from "./OrganizationSetup";

type OrganizerDashboardProps = {
  organization: Organization;
  displayName: string;
};

type EventStatus = "draft" | "published" | "cancelled";

type EventItem = {
  id: string;
  organization_id: string;
  created_by: string;
  title: string;
  description: string | null;
  location: string;
  event_date: string;
  start_time: string;
  end_time: string;
  capacity: number;
  status: EventStatus;
  created_at: string;
};

type EventForm = {
  title: string;
  description: string;
  location: string;
  event_date: string;
  start_time: string;
  end_time: string;
  capacity: string;
};

type VolunteerRegistration = {
  id: string;
  event_id: string;
  volunteer_id: string;
  status: "registered" | "cancelled";
};

type VolunteerProfile = {
  id: string;
  full_name: string;
};

type AttendanceRecord = {
  id: string;
  registration_id: string;
  hours: number;
  marked_at: string;
};

const emptyForm: EventForm = {
  title: "",
  description: "",
  location: "",
  event_date: "",
  start_time: "",
  end_time: "",
  capacity: "20",
};

function OrganizerDashboard({
  organization,
  displayName,
}: OrganizerDashboardProps) {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [registrations, setRegistrations] = useState<VolunteerRegistration[]>(
    [],
  );
  const [volunteerProfiles, setVolunteerProfiles] = useState<
    VolunteerProfile[]
  >([]);
  const [attendanceByRegId, setAttendanceByRegId] = useState<
    Record<string, AttendanceRecord>
  >({});
  const [hoursInputs, setHoursInputs] = useState<Record<string, string>>({});
  const [savingAttendanceId, setSavingAttendanceId] = useState<string | null>(
    null,
  );
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);
  const [loadingRegistrations, setLoadingRegistrations] = useState(false);

  const today = new Date();
  const todayString = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");

  const loadEvents = useCallback(async () => {
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("organization_id", organization.id)
      .order("event_date", { ascending: true });

    if (error) {
      setMessage(error.message);
    } else {
      setEvents((data ?? []) as EventItem[]);
    }

    setLoading(false);
  }, [organization.id]);

  async function loadEventVolunteers(eventId: string) {
    setExpandedEventId(eventId);
    setRegistrations([]);
    setVolunteerProfiles([]);
    setAttendanceByRegId({});
    setHoursInputs({});
    setLoadingRegistrations(true);
    setMessage("");

    const { data: registrationData, error: registrationError } = await supabase
      .from("registrations")
      .select("id, event_id, volunteer_id, status")
      .eq("event_id", eventId)
      .eq("status", "registered");

    if (registrationError) {
      setMessage(registrationError.message);
      setLoadingRegistrations(false);
      return;
    }

    const loadedRegistrations = (registrationData ??
      []) as VolunteerRegistration[];

    setRegistrations(loadedRegistrations);

    if (loadedRegistrations.length === 0) {
      setLoadingRegistrations(false);
      return;
    }

    const volunteerIds = loadedRegistrations.map(
      (registration) => registration.volunteer_id,
    );
    const registrationIds = loadedRegistrations.map(
      (registration) => registration.id,
    );

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("id, full_name")
      .in("id", volunteerIds);

    if (profileError) {
      setMessage(profileError.message);
      setLoadingRegistrations(false);
      return;
    }

    const { data: attendanceData, error: attendanceError } = await supabase
      .from("attendance")
      .select("id, registration_id, hours, marked_at")
      .in("registration_id", registrationIds);

    if (attendanceError) {
      setMessage(attendanceError.message);
    } else {
      const attendanceMap: Record<string, AttendanceRecord> = {};
      const initialHours: Record<string, string> = {};

      for (const record of (attendanceData ?? []) as AttendanceRecord[]) {
        attendanceMap[record.registration_id] = record;
        initialHours[record.registration_id] = String(record.hours);
      }

      setAttendanceByRegId(attendanceMap);
      setHoursInputs(initialHours);
    }

    setVolunteerProfiles(profileData ?? []);
    setLoadingRegistrations(false);
  }

  async function saveAttendance(registrationId: string, eventId: string) {
    const rawHours = hoursInputs[registrationId] ?? "";
    const parsedHours = Number(rawHours);

    if (!Number.isFinite(parsedHours) || parsedHours <= 0 || parsedHours > 24) {
      setMessage("Enter valid volunteer hours (greater than 0 and up to 24).");
      return;
    }

    setSavingAttendanceId(registrationId);
    setMessage("");

    const existing = attendanceByRegId[registrationId];

    if (existing) {
      const { error } = await supabase
        .from("attendance")
        .update({ hours: parsedHours })
        .eq("id", existing.id);

      if (error) {
        setMessage(error.message);
        setSavingAttendanceId(null);
        return;
      }

      setMessage("Volunteer hours updated.");
    } else {
      const { data: userData } = await supabase.auth.getUser();

      if (!userData.user) {
        setMessage("Please sign in again.");
        setSavingAttendanceId(null);
        return;
      }

      const { error } = await supabase.from("attendance").insert({
        registration_id: registrationId,
        marked_by: userData.user.id,
        hours: parsedHours,
      });

      if (error) {
        setMessage(error.message);
        setSavingAttendanceId(null);
        return;
      }

      setMessage("Attendance marked.");
    }

    setSavingAttendanceId(null);
    await loadEventVolunteers(eventId);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadEvents();
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [loadEvents]);

  function updateForm(field: keyof EventForm, value: string) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm);
    setMessage("");
    setShowForm(true);
  }

  function openEditForm(event: EventItem) {
    setEditingId(event.id);

    setForm({
      title: event.title,
      description: event.description ?? "",
      location: event.location,
      event_date: event.event_date,
      start_time: event.start_time.slice(0, 5),
      end_time: event.end_time.slice(0, 5),
      capacity: String(event.capacity),
    });

    setMessage("");
    setShowForm(true);
  }

  async function saveEvent(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    const submitter = (e.nativeEvent as SubmitEvent)
      .submitter as HTMLButtonElement | null;

    const status: "draft" | "published" =
      submitter?.value === "draft" ? "draft" : "published";

    const capacity = Number(form.capacity);

    if (!form.title.trim() || !form.location.trim()) {
      setMessage("Enter an event title and location.");
      return;
    }

    if (
      !form.event_date ||
      !form.start_time ||
      !form.end_time ||
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > 10000
    ) {
      setMessage("Enter a valid date, time and capacity (1–10000).");
      return;
    }

    if (form.event_date < todayString) {
      setMessage("Event date cannot be in the past.");
      return;
    }

    if (form.end_time <= form.start_time) {
      setMessage("End time must be later than start time.");
      return;
    }

    setSaving(true);

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      location: form.location.trim(),
      event_date: form.event_date,
      start_time: form.start_time,
      end_time: form.end_time,
      capacity,
      status,
    };

    try {
      if (editingId) {
        const { error } = await supabase
          .from("events")
          .update(payload)
          .eq("id", editingId)
          .eq("created_by", organization.owner_id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from("events").insert({
          ...payload,
          organization_id: organization.id,
          created_by: organization.owner_id,
        });

        if (error) throw error;
      }

      setShowForm(false);
      setEditingId(null);
      setForm(emptyForm);

      setMessage(
        editingId
          ? "Event updated successfully."
          : status === "draft"
            ? "Event saved as draft."
            : "Event published successfully.",
      );

      await loadEvents();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to save event.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteEvent(eventId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this event?",
    );

    if (!confirmed) return;

    setMessage("");

    const { error } = await supabase
      .from("events")
      .delete()
      .eq("id", eventId)
      .eq("created_by", organization.owner_id);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Event deleted successfully.");
    await loadEvents();
  }

  async function changeEventStatus(
    eventId: string,
    status: "draft" | "published",
  ) {
    setMessage("");

    const { error } = await supabase
      .from("events")
      .update({ status })
      .eq("id", eventId)
      .eq("created_by", organization.owner_id);

    if (error) {
      setMessage(error.message);
      return;
    }

    setMessage("Event status updated.");
    await loadEvents();
  }

  const publishedCount = events.filter(
    (event) => event.status === "published",
  ).length;

  const draftCount = events.filter((event) => event.status === "draft").length;

  return (
    <main className="volunteer-page organizer-dashboard">
      <section className="volunteer-heading">
        <span className="eyebrow">ORGANIZER SPACE</span>
        <h1>{organization.name}</h1>
        <p>Welcome back, {displayName}. Manage your organization and events.</p>
      </section>

      <section className="org-summary-card">
        <div className="org-summary-header">
          <div className="org-summary-icon">
            <Building2 size={22} />
          </div>

          <div>
            <h2>Organization Profile</h2>
            <span className="org-summary-contact">
              <Mail size={15} />
              {organization.contact_email}
            </span>
          </div>
        </div>

        {organization.description && (
          <p className="org-summary-description">{organization.description}</p>
        )}
      </section>

      <section className="organizer-stats">
        <article className="organizer-stat-card">
          <CalendarDays size={21} />
          <span>Total Events</span>
          <strong>{events.length}</strong>
        </article>

        <article className="organizer-stat-card">
          <Users size={21} />
          <span>Published Events</span>
          <strong>{publishedCount}</strong>
        </article>

        <article className="organizer-stat-card">
          <Pencil size={21} />
          <span>Drafts</span>
          <strong>{draftCount}</strong>
        </article>
      </section>

      <section className="organizer-events-section">
        <div className="organizer-section-heading">
          <div>
            <span className="eyebrow">YOUR ACTIVITIES</span>
            <h2>Manage Events</h2>
          </div>

          <button
            type="button"
            className="submit-button organizer-create-button"
            onClick={openCreateForm}
          >
            <CalendarPlus size={18} />
            Create Event
          </button>
        </div>

        {message && (
          <p className="auth-message" role="status">
            {message}
          </p>
        )}

        {showForm && (
          <form className="organizer-event-form" onSubmit={saveEvent}>
            <div className="organizer-form-heading">
              <h3>{editingId ? "Edit Event" : "Create New Event"}</h3>

              <button
                type="button"
                className="organizer-close-button"
                onClick={() => setShowForm(false)}
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <label>
              Event title
              <input
                value={form.title}
                onChange={(e) => updateForm("title", e.target.value)}
                placeholder="Community clean-up drive"
                maxLength={100}
                required
              />
            </label>

            <label>
              Description
              <textarea
                value={form.description}
                onChange={(e) => updateForm("description", e.target.value)}
                placeholder="Describe your event..."
                rows={4}
              />
            </label>

            <label>
              Location
              <input
                value={form.location}
                onChange={(e) => updateForm("location", e.target.value)}
                placeholder="Enter event location"
                maxLength={200}
                required
              />
            </label>

            <div className="organizer-form-grid">
              <label>
                Event date
                <input
                  type="date"
                  value={form.event_date}
                  min={todayString}
                  onChange={(e) => updateForm("event_date", e.target.value)}
                  required
                />
              </label>

              <label>
                Volunteer capacity
                <input
                  type="number"
                  min="1"
                  max="10000"
                  value={form.capacity}
                  onChange={(e) => updateForm("capacity", e.target.value)}
                  required
                />
              </label>

              <label>
                Start time
                <input
                  type="time"
                  value={form.start_time}
                  onChange={(e) => updateForm("start_time", e.target.value)}
                  required
                />
              </label>

              <label>
                End time
                <input
                  type="time"
                  value={form.end_time}
                  onChange={(e) => updateForm("end_time", e.target.value)}
                  required
                />
              </label>
            </div>

            <div className="organizer-form-actions">
              <button
                type="submit"
                name="status"
                value="draft"
                className="settings-cancel-button"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Draft"}
              </button>

              <button
                type="submit"
                name="status"
                value="published"
                className="submit-button"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update & Publish"
                    : "Publish Event"}
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <p>Loading events...</p>
        ) : events.length === 0 ? (
          <div className="volunteer-empty">
            <CalendarPlus size={34} />
            <h3>Ready to host your first event?</h3>
            <p>Create your first event and invite volunteers to participate.</p>
          </div>
        ) : (
          <div className="organizer-event-list">
            {events.map((event) => (
              <article className="organizer-event-card" key={event.id}>
                <div className="organizer-event-card-top">
                  <span className={`event-status status-${event.status}`}>
                    {event.status}
                  </span>

                  <div className="organizer-event-actions">
                    <button
                      type="button"
                      onClick={() => openEditForm(event)}
                      aria-label="Edit event"
                    >
                      <Pencil size={17} />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteEvent(event.id)}
                      aria-label="Delete event"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>

                <h3>{event.title}</h3>

                {event.description && <p>{event.description}</p>}

                <div className="organizer-event-meta">
                  <span>
                    <MapPin size={15} />
                    {event.location}
                  </span>

                  <span>
                    <CalendarDays size={15} />
                    {event.event_date}
                  </span>

                  <span>
                    <Clock size={15} />
                    {event.start_time.slice(0, 5)} –{" "}
                    {event.end_time.slice(0, 5)}
                  </span>

                  <span>
                    <Users size={15} />
                    Capacity: {event.capacity}
                  </span>
                </div>

                {expandedEventId === event.id && (
                  <div className="organizer-volunteer-list">
                    <h4>Registered Volunteers ({registrations.length})</h4>

                    {loadingRegistrations ? (
                      <p>Loading volunteers...</p>
                    ) : registrations.length === 0 ? (
                      <p>No volunteers have registered yet.</p>
                    ) : (
                      registrations.map((registration) => {
                        const profile = volunteerProfiles.find(
                          (item) => item.id === registration.volunteer_id,
                        );
                        const attendance = attendanceByRegId[registration.id];

                        return (
                          <div
                            className="organizer-volunteer-item"
                            key={registration.id}
                          >
                            <div>
                              <strong>
                                {profile?.full_name || "Name unavailable"}
                              </strong>
                              <p>
                                {attendance ? (
                                  <span className="attendance-badge">
                                    <CheckCircle2 size={13} />
                                    Attended • {attendance.hours} hrs
                                  </span>
                                ) : (
                                  "Registered"
                                )}
                              </p>
                            </div>

                            <div className="organizer-attendance-controls">
                              <input
                                type="number"
                                min="0.5"
                                max="24"
                                step="0.5"
                                placeholder="Hours"
                                aria-label={`Hours for ${profile?.full_name || "volunteer"}`}
                                value={hoursInputs[registration.id] ?? ""}
                                onChange={(e) =>
                                  setHoursInputs((current) => ({
                                    ...current,
                                    [registration.id]: e.target.value,
                                  }))
                                }
                              />

                              <button
                                type="button"
                                className="submit-button"
                                disabled={
                                  savingAttendanceId === registration.id
                                }
                                onClick={() =>
                                  saveAttendance(registration.id, event.id)
                                }
                              >
                                {savingAttendanceId === registration.id
                                  ? "Saving..."
                                  : attendance
                                    ? "Update Hours"
                                    : "Mark Attendance"}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {event.status === "draft" && (
                  <button
                    type="button"
                    className="submit-button"
                    onClick={() => changeEventStatus(event.id, "published")}
                  >
                    Publish Event
                  </button>
                )}

                {event.status === "published" && (
                  <>
                    <button
                      type="button"
                      className="settings-cancel-button"
                      onClick={() => {
                        if (expandedEventId === event.id) {
                          setExpandedEventId(null);
                          setRegistrations([]);
                          setVolunteerProfiles([]);
                          setAttendanceByRegId({});
                          setHoursInputs({});
                        } else {
                          loadEventVolunteers(event.id);
                        }
                      }}
                    >
                      <Users size={16} />
                      {expandedEventId === event.id
                        ? "Hide Volunteers"
                        : "View Volunteers"}
                    </button>

                    <button
                      type="button"
                      className="settings-cancel-button"
                      onClick={() => changeEventStatus(event.id, "draft")}
                    >
                      Unpublish Event
                    </button>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default OrganizerDashboard;
