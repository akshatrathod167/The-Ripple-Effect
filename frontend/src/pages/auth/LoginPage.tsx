import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getErrorMessage } from '../../api/client';
import { tokenStorage } from '../../api/tokenStorage';
import { getRoleHomePath } from '../../utils/format';
import { AlertBanner } from '../../components/ui/Primitives';
import { AuthSplitLayout } from './AuthSplitLayout';

interface LoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Clear any stale session tokens whenever visiting the login screen
    tokenStorage.clear();
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    defaultValues: { email: '', password: '', rememberMe: true },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setError(null);
    try {
      const user = await login(
        { email: values.email.trim(), password: values.password },
        values.rememberMe
      );
      navigate(getRoleHomePath(user.role), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password'));
    }
  };

  return (
    <AuthSplitLayout
      title="Sign in to RippleOps"
      subtitle="Enter your enterprise credentials to access your role workspace."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

        <div>
          <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
            Work Email
          </label>
          <div className="relative mt-1.5">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              {...register('email', { required: 'Email is required' })}
              className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-10 pr-4 text-sm text-[#111827] placeholder-[#9CA3AF] transition focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>
          {errors.email && <p className="mt-1 text-xs text-[#DC2626]">{errors.email.message}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
              Password
            </label>
            <Link to="/forgot-password" className="text-xs font-medium text-[#2563EB] hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Enter your password"
              {...register('password', { required: 'Password is required' })}
              className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-10 pr-11 text-sm text-[#111827] placeholder-[#9CA3AF] transition focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#6B7280] hover:text-[#111827]"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password && <p className="mt-1 text-xs text-[#DC2626]">{errors.password.message}</p>}
        </div>

        <label className="flex items-center gap-2.5 cursor-pointer select-none">
          <input
            type="checkbox"
            {...register('rememberMe')}
            className="h-4 w-4 rounded border-[#E5E7EB] text-[#172554] focus:ring-[#2563EB]"
          />
          <span className="text-sm text-[#6B7280]">Remember me on this device</span>
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#172554] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1e3a8a] disabled:opacity-60"
        >
          {isSubmitting ? 'Signing in...' : 'Sign in'}
          {!isSubmitting && <ArrowRight className="h-4 w-4" />}
        </button>

        <div className="pt-2 text-center">
          <p className="text-sm text-[#6B7280]">
            New to RippleOps?{' '}
            <Link to="/register" className="font-semibold text-[#2563EB] hover:underline">
              Create account
            </Link>
          </p>
        </div>
      </form>
    </AuthSplitLayout>
  );
}
