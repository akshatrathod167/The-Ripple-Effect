import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { authApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { AlertBanner } from '../../components/ui/Primitives';
import { AuthSplitLayout } from './AuthSplitLayout';

interface RegisterFormValues {
  full_name: string;
  email: string;
  password: string;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    defaultValues: { full_name: '', email: '', password: '' },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setError(null);
    setSuccess(null);
    try {
      await authApi.register({
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      setSuccess('Account created successfully. Redirecting you to sign in...');
      setTimeout(() => navigate('/login'), 1300);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to create account'));
    }
  };

  return (
    <AuthSplitLayout
      title="Create your account"
      subtitle="Register as an employee workspace member. Role elevation is managed by your organization manager."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
        {success && <AlertBanner type="success" message={success} />}

        <div>
          <label htmlFor="full_name" className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
            Full Name
          </label>
          <div className="relative mt-1.5">
            <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              id="full_name"
              type="text"
              placeholder="Alex Morgan"
              {...register('full_name', {
                required: 'Full name is required',
                minLength: { value: 2, message: 'Enter at least 2 characters' },
              })}
              className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-10 pr-4 text-sm text-[#111827] placeholder-[#9CA3AF] transition focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>
          {errors.full_name && <p className="mt-1 text-xs text-[#DC2626]">{errors.full_name.message}</p>}
        </div>

        <div>
          <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
            Work Email
          </label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              id="email"
              type="email"
              placeholder="name@company.com"
              {...register('email', { required: 'Work email is required' })}
              className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-10 pr-4 text-sm text-[#111827] placeholder-[#9CA3AF] transition focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>
          {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
            Password
          </label>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Minimum 8 characters"
              {...register('password', {
                required: 'Password is required',
                minLength: { value: 6, message: 'Password must be at least 6 characters' },
              })}
              className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-10 pr-11 text-sm text-[#111827] placeholder-[#9CA3AF] transition focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#6B7280] hover:text-[#111827]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-[#DC2626]">{errors.password.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#172554] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1e3a8a] disabled:opacity-60"
        >
          {isSubmitting ? 'Creating account...' : 'Create account'}
          {!isSubmitting && <ArrowRight className="h-4 w-4" />}
        </button>

        <div className="pt-2 text-center">
          <p className="text-sm text-[#6B7280]">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-[#2563EB] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
