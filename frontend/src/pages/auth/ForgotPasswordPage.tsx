import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, Mail } from 'lucide-react';
import { authApi } from '../../api/services';
import { getErrorMessage } from '../../api/client';
import { AlertBanner } from '../../components/ui/Primitives';
import { AuthSplitLayout } from './AuthSplitLayout';

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'request' | 'confirm'>('request');
  const [debugToken, setDebugToken] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reqForm = useForm<{ email: string }>();
  const confirmForm = useForm<{ token: string; new_password: string }>();

  const onRequest = async (values: { email: string }) => {
    setError(null);
    setMessage(null);
    try {
      const res = await authApi.requestPasswordReset({ email: values.email.trim() });
      setMessage(res.message);
      if (res.debug_token) {
        setDebugToken(res.debug_token);
        confirmForm.setValue('token', res.debug_token);
      }
      setStep('confirm');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to request password reset'));
    }
  };

  const onConfirm = async (values: { token: string; new_password: string }) => {
    setError(null);
    setMessage(null);
    try {
      const res = await authApi.confirmPasswordReset({
        token: values.token.trim(),
        new_password: values.new_password,
      });
      setMessage(res.message + '. Redirecting to sign in...');
      setTimeout(() => navigate('/login'), 1400);
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid or expired reset token'));
    }
  };

  return (
    <AuthSplitLayout
      title={step === 'request' ? 'Reset your password' : 'Enter reset token'}
      subtitle={
        step === 'request'
          ? 'Enter your account email to generate a password reset token.'
          : 'Paste your reset token and choose a new password.'
      }
    >
      <div className="space-y-5">
        {error && <AlertBanner type="error" message={error} onClose={() => setError(null)} />}
        {message && <AlertBanner type="success" message={message} />}
        {debugToken && (
          <AlertBanner
            type="info"
            message={`Development reset token returned by API: ${debugToken}`}
          />
        )}

        {step === 'request' ? (
          <form onSubmit={reqForm.handleSubmit(onRequest)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
                Work Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <input
                  type="email"
                  placeholder="name@company.com"
                  {...reqForm.register('email', { required: 'Email is required' })}
                  className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-10 pr-4 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={reqForm.formState.isSubmitting}
              className="h-11 w-full rounded-xl bg-[#172554] px-5 text-sm font-semibold text-white transition hover:bg-[#1e3a8a] disabled:opacity-60"
            >
              {reqForm.formState.isSubmitting ? 'Requesting...' : 'Send reset token'}
            </button>
          </form>
        ) : (
          <form onSubmit={confirmForm.handleSubmit(onConfirm)} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
                Reset Token
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <input
                  type="text"
                  placeholder="Paste reset token"
                  {...confirmForm.register('token', { required: 'Reset token is required' })}
                  className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-10 pr-4 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#374151]">
                New Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <input
                  type="password"
                  placeholder="Choose a new password"
                  {...confirmForm.register('new_password', {
                    required: 'New password is required',
                    minLength: { value: 6, message: 'Minimum 6 characters' },
                  })}
                  className="h-11 w-full rounded-xl border border-[#E5E7EB] bg-[#F7F8FA] pl-10 pr-4 text-sm focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={confirmForm.formState.isSubmitting}
              className="h-11 w-full rounded-xl bg-[#172554] px-5 text-sm font-semibold text-white transition hover:bg-[#1e3a8a] disabled:opacity-60"
            >
              {confirmForm.formState.isSubmitting ? 'Updating...' : 'Confirm password reset'}
            </button>
          </form>
        )}

        <div className="pt-2 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
