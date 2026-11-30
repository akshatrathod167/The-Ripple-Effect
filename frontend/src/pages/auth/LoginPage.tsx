import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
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
  const [authMode, setAuthMode] = useState<'email' | 'sso'>('email');

  useEffect(() => {
    // Clear any stale session tokens whenever visiting the login screen
    tokenStorage.clear();
  }, []);

  const {
    register,
    handleSubmit,
    setValue,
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
    <AuthSplitLayout>
      <div className="rounded-3xl border border-white/10 bg-[#10121A]/80 backdrop-blur-xl p-8 sm:p-10 shadow-2xl">
        <div className="text-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Welcome Back
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-slate-400">
            Sign Up With Your Account To Start Explore Our Future Ecosystem
          </p>
        </div>

        {/* Auth Mode Toggle Pill (Matching Image 2) */}
        <div className="mt-6 flex rounded-full border border-white/10 bg-black/40 p-1">
          <button
            type="button"
            onClick={() => setAuthMode('email')}
            className={`flex-1 rounded-full py-2 text-xs font-semibold transition-all ${
              authMode === 'email'
                ? 'border border-[#00F5A0] bg-[#00F5A0]/10 text-[#00F5A0] shadow-[0_0_12px_rgba(0,245,160,0.25)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Email account
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode('sso');
              setValue('email', 'manager@rippleops.demo');
              setValue('password', 'Manager@123');
            }}
            className={`flex-1 rounded-full py-2 text-xs font-semibold transition-all ${
              authMode === 'sso'
                ? 'border border-[#00F5A0] bg-[#00F5A0]/10 text-[#00F5A0] shadow-[0_0_12px_rgba(0,245,160,0.25)]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Demo Auto-Fill
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
          {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}

          {/* Email Field */}
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Email
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="Enter your email here"
                {...register('email', { required: 'Email is required' })}
                className="h-12 w-full rounded-full border border-white/10 bg-black/40 pl-11 pr-4 text-sm text-white placeholder-slate-500 transition-all focus:border-[#00F5A0] focus:bg-black/60 focus:outline-none focus:ring-1 focus:ring-[#00F5A0]"
              />
            </div>
            {errors.email && (
              <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>
            )}
          </div>

          {/* Password Field */}
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-slate-400 hover:text-[#00F5A0] transition-colors"
              >
                Forgot Password?
              </Link>
            </div>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••••••"
                {...register('password', { required: 'Password is required' })}
                className="h-12 w-full rounded-full border border-white/10 bg-black/40 pl-11 pr-11 text-sm text-white placeholder-slate-500 transition-all focus:border-[#00F5A0] focus:bg-black/60 focus:outline-none focus:ring-1 focus:ring-[#00F5A0]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#00F5A0] transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>
            )}
          </div>

          {/* Remember Me */}
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                {...register('rememberMe')}
                className="h-4 w-4 rounded border-white/20 bg-black/40 text-[#00F5A0] focus:ring-[#00F5A0] accent-[#00F5A0]"
              />
              <span className="text-xs text-slate-400">Remember me</span>
            </label>
          </div>

          {/* Glowing Green Pill Action Button (Matching Image 2) */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-full bg-gradient-to-r from-[#00D992] via-[#00F5A0] to-[#05FFA1] py-3.5 text-sm font-bold text-[#08090C] tracking-wide shadow-[0_0_25px_rgba(0,245,160,0.35)] transition-all hover:brightness-110 hover:shadow-[0_0_35px_rgba(0,245,160,0.5)] active:scale-[0.99] disabled:opacity-60"
            >
              {isSubmitting ? 'Signing In...' : 'Sign In Now'}
            </button>
          </div>

          {/* Bottom Switch to Sign Up */}
          <div className="pt-4 text-center">
            <p className="text-xs text-slate-400">
              Don't have access yet?{' '}
              <Link to="/register" className="font-semibold text-[#00F5A0] hover:underline">
                Sign Up
              </Link>
            </p>
          </div>
        </form>
      </div>
    </AuthSplitLayout>
  );
}
