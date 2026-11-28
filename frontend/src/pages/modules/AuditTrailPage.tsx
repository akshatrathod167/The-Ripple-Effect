import { useEffect, useState } from 'react';
import { Filter, ShieldCheck } from 'lucide-react';
import { auditApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import type { AuditLogOut } from '../../types/api';
import { formatDateTime, formatStatusLabel } from '../../utils/format';
import { AppLayout } from '../../components/layout/AppLayout';
import { AlertBanner, Card, EmptyState, Skeleton } from '../../components/ui/Primitives';

export function AuditTrailPage() {
  const [logs, setLogs] = useState<AuditLogOut[]>([]);
  const [entityType, setEntityType] = useState('');
  const [actorId, setActorId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await auditApi.list({
        entity_type: entityType.trim() || undefined,
        actor_id: actorId.trim() ? Number(actorId.trim()) : undefined,
        limit: 100,
      });
      setLogs(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load audit logs'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <AppLayout
      title="Audit Trail"
      subtitle="Immutable governance log of authentication, role changes, projects, work, and decision actions."
      breadcrumbs={[{ label: 'Audit Trail' }]}
    >
      <div className="space-y-5">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

        <Card className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase text-[#6B7280]">
              Entity Type
            </label>
            <select
              value={entityType}
              onChange={(e) => setEntityType(e.target.value)}
              className="mt-1 h-9 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-xs"
            >
              <option value="">All Entities</option>
              <option value="User">User</option>
              <option value="Project">Project</option>
              <option value="WorkAssignment">WorkAssignment</option>
              <option value="Decision">Decision</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase text-[#6B7280]">
              Actor User ID
            </label>
            <input
              type="number"
              value={actorId}
              onChange={(e) => setActorId(e.target.value)}
              placeholder="Any"
              className="mt-1 h-9 w-28 rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={loadLogs}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#172554] px-4 text-xs font-semibold text-white hover:bg-[#1e3a8a]"
          >
            <Filter className="h-3.5 w-3.5" />
            Apply Filters
          </button>
        </Card>

        {loading ? (
          <Card>
            <Skeleton className="h-8 w-full" />
            <Skeleton className="mt-3 h-8 w-full" />
            <Skeleton className="mt-3 h-8 w-full" />
          </Card>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title="No audit events matched"
            description="Adjust your entity or actor filters to inspect historical events."
          />
        ) : (
          <Card padding="p-0" className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#F7F8FA] text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  <tr>
                    <th className="px-5 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-5 py-3">Changes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F7F8FA]/60">
                      <td className="px-5 py-3 text-xs text-[#6B7280] whitespace-nowrap">
                        {formatDateTime(log.created_at)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#111827] text-xs">
                        {formatStatusLabel(log.action)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#374151]">
                        {log.entity_type || '—'} {log.entity_id ? `#${log.entity_id}` : ''}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6B7280]">
                        {log.actor_id ? `User #${log.actor_id}` : 'System'}
                      </td>
                      <td className="px-5 py-3 text-xs">
                        {log.changes ? (
                          <code className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-[#111827]">
                            {JSON.stringify(log.changes)}
                          </code>
                        ) : (
                          <span className="text-[#6B7280]">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
