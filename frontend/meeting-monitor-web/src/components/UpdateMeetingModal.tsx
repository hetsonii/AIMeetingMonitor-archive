import { useState, useEffect } from "react";
import type { ChangeEvent } from "react";
import Flatpickr from "react-flatpickr";
import "flatpickr/dist/themes/material_blue.css";
import Modal from "./Modal";
import { updateMeeting, type UpdateMeetingInput } from "../services/meetings.client";
import type { Meeting } from "../features/meeting/types";

type Props = {
  open: boolean;
  onClose: () => void;
  onUpdated?: () => void;
  meeting: Meeting;
};

export default function UpdateMeetingModal({ open, onClose, onUpdated, meeting }: Props) {
  const [form, setForm] = useState<UpdateMeetingInput>({
    link: meeting.link,
    title: meeting.title,
    description: meeting.description ?? "",
    start: meeting.startTime ?? "",
    end: meeting.endTime ?? "",
  });
  const [startDate, setStartDate] = useState<Date>(new Date(meeting.startTime ?? ""));
  const [endDate, setEndDate] = useState<Date>(new Date(meeting.endTime ?? ""));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | undefined>();

  // Reset form when meeting changes or modal opens
  useEffect(() => {
    if (open) {
      setForm({
        link: meeting.link,
        title: meeting.title,
        description: meeting.description ?? "",
        start: meeting.startTime ?? "",
        end: meeting.endTime ?? "",
      });
      setStartDate(new Date(meeting.startTime ?? ""));
      setEndDate(new Date(meeting.endTime ?? ""));
      setError(undefined);
    }
  }, [open, meeting]);

  const closeModal = () => {
    setError(undefined);
    onClose();
  };

  const handleFieldChange =
    <Field extends keyof UpdateMeetingInput>(field: Field) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.currentTarget;
      setForm((prev) => ({ ...prev, [field]: value }));
    };

  async function handleUpdate() {
    if (!form.title?.trim()) {
      setError("Title is required.");
      return;
    }
    if (!form.link?.trim()) {
      setError("Discord link is required.");
      return;
    }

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
      await updateMeeting(meeting.id, {
        link: form.link.trim(),
        title: form.title.trim(),
        description: form.description?.trim() ?? "",
        start: startIso,
        end: endIso,
      });
      onUpdated?.();
      closeModal();
    } catch (err: unknown) {
      setError((err as Error)?.message || "Failed to update meeting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={closeModal} title="Update Meeting">
      <div className="meeting-modal__stack">
        <label className="profile-form">
          <span>Title</span>
          <input value={form.title} onChange={handleFieldChange("title")} placeholder="Weekly sync" />
        </label>
        <label className="profile-form">
          <span>Discord Link</span>
          <input
            value={form.link}
            onChange={handleFieldChange("link")}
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
          <button onClick={handleUpdate} className="mm-primary-button" disabled={saving}>
            {saving ? "Updating..." : "Update meeting"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
