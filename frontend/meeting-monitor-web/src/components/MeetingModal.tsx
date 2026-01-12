import { useState } from "react";
import type { ChangeEvent } from "react";
import Flatpickr from "react-flatpickr";
import "flatpickr/dist/themes/material_blue.css";
import Modal from "./Modal";
import { createMeeting, type CreateMeetingInput } from "../services/meetings.client";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated?: (id: string) => void;
};

const INITIAL_FORM: CreateMeetingInput = {
  link: "",
  title: "",
  description: "",
  start: "",
  end: "",
};

export default function NewMeetingModal({ open, onClose, onCreated }: Props) {
  const getDefaultStart = () => {
    const date = new Date();
    date.setMinutes(date.getMinutes() + 5);
    return date;
  };
  
  const getDefaultEnd = () => {
    const date = new Date();
    date.setMinutes(date.getMinutes() + 35);
    return date;
  };

  const [form, setForm] = useState<CreateMeetingInput>({
    ...INITIAL_FORM,
    start: getDefaultStart().toISOString(),
    end: getDefaultEnd().toISOString(),
  });
  const [startDate, setStartDate] = useState<Date>(getDefaultStart());
  const [endDate, setEndDate] = useState<Date>(getDefaultEnd());
  const [discordLink, setDiscordLink] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const resetForm = () => {
    const newStart = getDefaultStart();
    const newEnd = getDefaultEnd();
    setForm({
      ...INITIAL_FORM,
      start: newStart.toISOString(),
      end: newEnd.toISOString(),
    });
    setStartDate(newStart);
    setEndDate(newEnd);
    setDiscordLink("");
    setError(undefined);
  };

  const closeModal = () => {
    resetForm();
    onClose();
  };

  const handleFieldChange =
    <Field extends keyof CreateMeetingInput>(field: Field) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.currentTarget;
      setForm((prev) => ({ ...prev, [field]: value }));
    };

  async function handleCreate() {
    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }
    const link = discordLink.trim();
    if (!link) {
      setError("Discord link is required.");
      return;
    }
    const finalLink = link;

    if (!startDate || !endDate) {
      setError("Please provide valid start and end times.");
      return;
    }
    
    const startIso = startDate.toISOString();
    const endIso = endDate.toISOString();

    if (startDate >= endDate) {
      setError("End time must be after the start time.");
      return;
    }

    try {
      setSaving(true);
      setError(undefined);
      const meetingId = await createMeeting({
        link: finalLink,
        title: form.title.trim(),
        description: form.description?.trim() ?? "",
        start: startIso,
        end: endIso,
        addToCalendar: true,
      });
      onCreated?.(meetingId);
      closeModal();
    } catch (err: unknown) {
      setError((err as Error)?.message || "Failed to create meeting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={closeModal} title="Create Meeting">
      <div className="meeting-modal__stack">
        <label className="profile-form">
          <span>Title</span>
          <input value={form.title} onChange={handleFieldChange("title")} placeholder="Weekly sync" />
        </label>
        <label className="profile-form">
          <span>Discord Link</span>
          <input
            value={discordLink}
            onChange={(event) => setDiscordLink(event.currentTarget.value)}
            placeholder="https://discord.com/channels/123.../456... or discord://discord.com/channels/123.../456..."
          />
        </label>
        <label className="profile-form">
          <span>Description (optional)</span>
          <textarea value={form.description} onChange={handleFieldChange("description")} rows={3} />
        </label>
        <div className="profile-form__grid profile-form__grid--two" style={{ gap: '16px' }}>
          <div>
            <label style={{ fontWeight: '500', marginBottom: '8px', display: 'block', color: '#495057' }}>
              Start time
            </label>
            <Flatpickr
              value={startDate}
              options={{
                enableTime: true,
                dateFormat: "Y-m-d h:i K",
                noCalendar: false,
                time_24hr: false,
                minuteIncrement: 1,
                onClose: (selectedDates) => {
                  if (selectedDates.length > 0) {
                    setStartDate(selectedDates[0]);
                  }
                }
              }}
              className="flatpickr-input"
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                border: '2px solid #e0e0e0',
                fontSize: '0.95rem',
                width: '100%',
                cursor: 'pointer',
                transition: 'all 0.2s',
                backgroundColor: '#fff',
                boxSizing: 'border-box'
              }}
            />
          </div>
          <div>
            <label style={{ fontWeight: '500', marginBottom: '8px', display: 'block', color: '#495057' }}>
              End time
            </label>
            <Flatpickr
              value={endDate}
              options={{
                enableTime: true,
                dateFormat: "Y-m-d h:i K",
                noCalendar: false,
                time_24hr: false,
                minuteIncrement: 1,
                onClose: (selectedDates) => {
                  if (selectedDates.length > 0) {
                    setEndDate(selectedDates[0]);
                  }
                }
              }}
              className="flatpickr-input"
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                border: '2px solid #e0e0e0',
                fontSize: '0.95rem',
                width: '100%',
                cursor: 'pointer',
                transition: 'all 0.2s',
                backgroundColor: '#fff',
                boxSizing: 'border-box'
              }}
            />
          </div>
        </div>
        {error && <div className="profile-form__error">{error}</div>}
        <div className="meeting-modal__actions">
          <button onClick={handleCreate} className="mm-primary-button" disabled={saving}>
            {saving ? "Creating..." : "Create meeting"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
