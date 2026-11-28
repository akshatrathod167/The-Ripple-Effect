import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Calendar, Check, Clock, Link2, MapPin, Plus, X, XCircle } from 'lucide-react';
import { meetingsApi, projectsApi, teamsApi, usersApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type {
  MeetingOut,
  ParticipantResponse,
  ProjectOut,
  TeamOut,
  UserOut,
} from '../../types/api';
import { formatDateTime } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';
import { Modal } from '../../components/ui/Modal';
import { StatusBadge } from '../../components/ui/StatusBadge';

interface MeetingFormValues {
  title: string;
  description: string;
  scheduled_at: string;
  duration_minutes: number;
  location: string;
  meeting_link: string;
  project_id: string;
}

export function MeetingsPage() {
  const { user } = useAuth();
  const isManager = user?.role === 'manager';

  const [meetings, setMeetings] = useState<MeetingOut[]>([]);
  const [projects, setProjects] = useState<ProjectOut[]>([]);
  const [teams, setTeams] = useState<TeamOut[]>([]);
  const [users, setUsers] = useState<UserOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [selectedParticipants, setSelectedParticipants] = useState<number[]>([]);
  const [selectedTeams, setSelectedTeams] = useState<number[]>([]);
  const [cancelTarget, setCancelTarget] = useState<MeetingOut | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  const form = useForm<MeetingFormValues>({
    defaultValues: {
      title: '',
      description: '',
      scheduled_at: '',
      duration_minutes: 60,
      location: '',
      meeting_link: '',
      project_id: '',
    },
  });

  useEffect(() => {
    Promise.all([
      meetingsApi.list(),
      projectsApi.list(),
      teamsApi.list(),
      isManager ? usersApi.list() : Promise.resolve([]),
    ])
      .then(([mtg, proj, tms, usr]) => {
        setMeetings(mtg);
        setProjects(proj);
        setTeams(tms);
        setUsers(usr);
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load meetings')))
      .finally(() => setLoading(false));
  }, [isManager]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meetings
      .filter(
        (m) =>
          !q ||
          m.title.toLowerCase().includes(q) ||
          (m.description ?? '').toLowerCase().includes(q) ||
          (m.location ?? '').toLowerCase().includes(q)
      )
      .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime());
  }, [meetings, search]);

  const toggle = (id: number, list: number[], setter: (v: number[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const onCreate = async (values: MeetingFormValues) => {
    setError(null);
    try {
      const created = await meetingsApi.create({
        title: values.title.trim(),
        description: values.description.trim() || undefined,
        scheduled_at: new Date(values.scheduled_at).toISOString(),
        duration_minutes: Number(values.duration_minutes) || 60,
        location: values.location.trim() || undefined,
        meeting_link: values.meeting_link.trim() || undefined,
        project_id: values.project_id ? Number(values.project_id) : null,
        participant_ids: selectedParticipants,
        team_ids: selectedTeams,
      });
      setMeetings((prev) => [created, ...prev]);
      setCreateOpen(false);
      form.reset();
      setSelectedParticipants([]);
      setSelectedTeams([]);
      setSuccess('Meeting scheduled and participants notified.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to schedule meeting'));
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    try {
      const updated = await meetingsApi.cancel(cancelTarget.id, cancelReason.trim() || undefined);
      setMeetings((prev) => prev.map((m) => (m.id === cancelTarget.id ? updated : m)));
      setCancelTarget(null);
      setCancelReason('');
      setSuccess('Meeting cancelled and participants notified.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to cancel meeting'));
    }
  };

  const handleRespond = async (meetingId: number, response: ParticipantResponse) => {
    try {
      const res = await meetingsApi.respond(meetingId, response);
      setSuccess(res.message);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to record RSVP'));
    }
  };

  return (
    <AppLayout
      title="Meetings"
      subtitle="Coordinate alignment reviews, invite teams or individuals, and manage RSVPs."
      breadcrumbs={[{ label: 'Meetings' }]}
      searchQuery={search}
      onSearchChange={setSearch}
      actions={
        isManager && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#172554] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e3a8a]"
          >
            <Plus className="h-4 w-4" />
            Schedule Meeting
          </button>
        )
      }
    >
      <div className="space-y-5">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
        {success && <AlertBanner type="success" message={success} onClose={() => setSuccess(null)} />}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[1, 2].map((i) => (
              <Card key={i}>
                <Skeleton className="h-5 w-44" />
                <Skeleton className="mt-3 h-12 w-full" />
              </Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Calendar className="h-6 w-6" />}
            title="No meetings scheduled"
            description="Scheduled review meetings and invitations will appear here."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filtered.map((m) => (
              <Card key={m.id} className="flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-[#6B7280]">MTG-{m.id}</span>
                    <StatusBadge status={m.status} />
                  </div>
                  <h3 className="mt-1.5 text-base font-bold text-[#111827]">{m.title}</h3>
                  {m.description && <p className="mt-1 text-xs text-[#6B7280]">{m.description}</p>}

                  <div className="mt-3 space-y-1.5 text-xs text-[#6B7280]">
                    <p className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                      {formatDateTime(m.scheduled_at)} · {m.duration_minutes} min
                    </p>
                    {m.location && (
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[#6B7280]" />
                        {m.location}
                      </p>
                    )}
                    {m.meeting_link && (
                      <p className="flex items-center gap-2">
                        <Link2 className="h-3.5 w-3.5 text-[#16A34A]" />
                        <a
                          href={m.meeting_link}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#2563EB] hover:underline truncate"
                        >
                          {m.meeting_link}
                        </a>
                      </p>
                    )}
                  </div>
                </div>

                {m.status === 'scheduled' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E7EB] pt-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRespond(m.id, 'accepted')}
                        className="inline-flex items-center gap-1 rounded-lg bg-green-50 px-2.5 py-1 text-xs font-semibold text-[#16A34A] hover:bg-green-100"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(m.id, 'declined')}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-xs font-semibold text-[#DC2626] hover:bg-red-100"
                      >
                        <X className="h-3.5 w-3.5" />
                        Decline
                      </button>
                    </div>

                    {isManager && (
                      <button
                        type="button"
                        onClick={() => setCancelTarget(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-[#DC2626] hover:bg-red-50"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel Meeting
                      </button>
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Schedule Meeting Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Meeting"
        maxWidth="max-w-xl"
      >
        <form onSubmit={form.handleSubmit(onCreate)} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">Title *</label>
            <input
              type="text"
              {...form.register('title', { required: true })}
              placeholder="Sprint Impact Alignment Sync"
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">Date & Time *</label>
              <input
                type="datetime-local"
                {...form.register('scheduled_at', { required: true })}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">
                Duration (minutes)
              </label>
              <input
                type="number"
                {...form.register('duration_minutes')}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">Location</label>
              <input
                type="text"
                {...form.register('location')}
                placeholder="Conf Room B / Remote"
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">Meeting Link</label>
              <input
                type="url"
                {...form.register('meeting_link')}
                placeholder="https://meet.example.com/abc"
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase text-[#374151]">Project (optional)</label>
            <select
              {...form.register('project_id')}
              className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-sm"
            >
              <option value="">None</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          {teams.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">Invite Teams</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {teams.map((t) => {
                  const active = selectedTeams.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggle(t.id, selectedTeams, setSelectedTeams)}
                      className={`rounded-lg border px-2.5 py-1 text-xs ${
                        active
                          ? 'border-[#172554] bg-[#172554] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#6B7280]'
                      }`}
                    >
                      {t.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {users.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase text-[#374151]">
                Invite Participants
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                {users.map((u) => {
                  const active = selectedParticipants.includes(u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggle(u.id, selectedParticipants, setSelectedParticipants)}
                      className={`rounded-lg border px-2.5 py-1 text-xs ${
                        active
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-[#E5E7EB] bg-white text-[#6B7280]'
                      }`}
                    >
                      {u.full_name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#172554] px-5 py-2 text-sm font-semibold text-white"
            >
              Schedule
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title={`Cancel Meeting — ${cancelTarget?.title}`}
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Reason for cancellation (notifies all invitees)..."
            className="w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="rounded-xl border border-[#E5E7EB] px-4 py-2 text-sm font-medium"
            >
              Keep Meeting
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-xl bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white"
            >
              Cancel Meeting
            </button>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
