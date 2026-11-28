import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Building2, Mail, Shield, UserCheck } from 'lucide-react';
import { departmentsApi, usersApi } from '../api/services';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { DepartmentOut } from '../types/api';
import { formatDate, formatRole, getInitials } from '../utils/format';
import { AppLayout } from '../components/layout/AppLayout';
import { AlertBanner, Card } from '../components/ui/Primitives';

interface ProfileForm {
  full_name: string;
  department_id: string;
}

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [departments, setDepartments] = useState<DepartmentOut[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<ProfileForm>();

  useEffect(() => {
    departmentsApi.list().then(setDepartments).catch(() => {});
  }, []);

  useEffect(() => {
    if (user) {
      reset({
        full_name: user.full_name,
        department_id: user.department_id ? String(user.department_id) : '',
      });
    }
  }, [user, reset]);

  const onSubmit = async (values: ProfileForm) => {
    setError(null);
    setSuccess(null);
    try {
      await usersApi.updateMe({
        full_name: values.full_name.trim(),
        department_id: values.department_id ? Number(values.department_id) : null,
      });
      await refreshUser();
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update profile'));
    }
  };

  if (!user) return null;

  return (
    <AppLayout
      title="My Profile"
      subtitle="Manage your personal account details and department affiliation."
      breadcrumbs={[{ label: 'Profile' }]}
    >
      <div className="mx-auto max-w-3xl space-y-6">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
        {success && <AlertBanner type="success" message={success} onClose={() => setSuccess(null)} />}

        <Card className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#172554] text-lg font-bold text-white">
              {getInitials(user.full_name)}
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#111827]">{user.full_name}</h2>
              <p className="text-sm text-[#6B7280] flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5" />
                {user.email}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#2563EB]">
                  <Shield className="h-3 w-3" />
                  {formatRole(user.role)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-medium text-[#16A34A]">
                  <UserCheck className="h-3 w-3" />
                  {user.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
            </div>
          </div>
          <div className="text-left sm:text-right text-xs text-[#6B7280]">
            <p>User ID: #{user.id}</p>
            <p className="mt-1">Joined {formatDate(user.created_at)}</p>
          </div>
        </Card>

        <Card>
          <h3 className="text-base font-semibold text-[#111827]">Account Settings</h3>
          <p className="mt-0.5 text-xs text-[#6B7280]">
            Update your display name or department assignment via PATCH /api/users/me.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
                Full Name
              </label>
              <input
                type="text"
                {...register('full_name', { required: true })}
                className="mt-1.5 h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] px-3.5 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
                Department
              </label>
              <div className="relative mt-1.5">
                <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <select
                  {...register('department_id')}
                  className="h-10 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-10 pr-4 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                >
                  <option value="">No department selected</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-[#172554] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1e3a8a] disabled:opacity-60"
              >
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Card>
      </div>
    </AppLayout>
  );
}
