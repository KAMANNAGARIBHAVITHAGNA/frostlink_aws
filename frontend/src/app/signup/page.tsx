'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  HeartHandshake,
  Home,
  ShieldCheck,
  Snowflake,
  Warehouse,
} from 'lucide-react';
import { api, ApiError, SESSION_STORAGE_KEY } from '../../lib/api';
import {
  cognitoConfirmSignUp,
  cognitoResendCode,
  cognitoSignUp,
  isCognitoConfigured,
} from '../../lib/cognito';

type SignupRole = 'VOLUNTEER' | 'COLLECTION_COORDINATOR' | 'SHELTER_COORDINATOR' | 'ADMIN';

const SUPER_ADMIN_EMAIL = 'puttasujith265@gmail.com';

const ROLE_OPTIONS: Array<{
  role: SignupRole;
  title: string;
  desc: string;
  Icon: typeof HeartHandshake;
}> = [
  {
    role: 'VOLUNTEER',
    title: 'Volunteer',
    desc: 'Reserve and deliver winter bundles to open shelters.',
    Icon: HeartHandshake,
  },
  {
    role: 'COLLECTION_COORDINATOR',
    title: 'Collection Coordinator',
    desc: 'Manage hub stock, donations, and damaged quarantine.',
    Icon: Warehouse,
  },
  {
    role: 'SHELTER_COORDINATOR',
    title: 'Shelter Coordinator',
    desc: 'Publish night shelter needs and confirm deliveries.',
    Icon: Home,
  },
];

export default function SignupPage() {
  const router = useRouter();
  const [role, setRole] = useState<SignupRole>('VOLUNTEER');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [scopeId, setScopeId] = useState('pt-central');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verifyStep, setVerifyStep] = useState(false);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyNotice, setVerifyNotice] = useState<string | null>(null);
  const useCognito = isCognitoConfigured();
  const isSuperAdminEmail = email.trim().toLowerCase() === SUPER_ADMIN_EMAIL;

  useEffect(() => {
    if (isSuperAdminEmail && role !== 'ADMIN') {
      setRole('ADMIN');
      setScopeId('');
    } else if (!isSuperAdminEmail && role === 'ADMIN') {
      setRole('VOLUNTEER');
      setScopeId('');
    }
  }, [isSuperAdminEmail, role]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.localStorage.getItem(SESSION_STORAGE_KEY)) {
      router.replace('/console');
    }
  }, [router]);

  const passwordChecks = [
    { label: 'At least 10 characters', ok: password.length >= 10 },
    { label: 'Uppercase letter (A–Z)', ok: /[A-Z]/.test(password) },
    { label: 'Lowercase letter (a–z)', ok: /[a-z]/.test(password) },
    { label: 'Number (0–9)', ok: /[0-9]/.test(password) },
    { label: 'Special character (!@#$…)', ok: /[^A-Za-z0-9]/.test(password) },
  ];
  const passedCount = passwordChecks.filter((c) => c.ok).length;
  const isStrongPassword = passedCount === passwordChecks.length;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const canSubmit = !busy && isStrongPassword && passwordsMatch;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isStrongPassword || !passwordsMatch) return;
    setError(null);
    setBusy(true);
    try {
      if (useCognito) {
        if (!isSuperAdminEmail && role !== 'ADMIN') {
          const chosenScope =
            role === 'COLLECTION_COORDINATOR' || role === 'SHELTER_COORDINATOR' ? scopeId : '';
          try {
            window.localStorage.setItem(
              'frostlink_pending_onboarding',
              JSON.stringify({ role, scopeId: chosenScope }),
            );
          } catch {
            // Ignore storage quota issues
          }
        } else {
          try {
            window.localStorage.removeItem('frostlink_pending_onboarding');
          } catch {
            // Ignore storage quota issues
          }
        }
        const res = await cognitoSignUp({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          phone: phone.trim() || undefined,
        });
        if (res.userConfirmed) {
          router.push('/login');
        } else {
          setVerifyStep(true);
          setVerifyNotice(`We sent a 6-digit verification code to ${email.trim()}.`);
        }
        return;
      }

      const res = await api.signup({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password,
        role,
        scopeId:
          role === 'COLLECTION_COORDINATOR'
            ? scopeId
            : role === 'SHELTER_COORDINATOR'
              ? scopeId
              : undefined,
      });
      window.localStorage.setItem(SESSION_STORAGE_KEY, res.data.token);
      router.push('/console');
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Unable to create account.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmCode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await cognitoConfirmSignUp(email.trim(), verifyCode);
      router.push('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResendCode() {
    setError(null);
    try {
      await cognitoResendCode(email.trim());
      setVerifyNotice(`A new verification code was sent to ${email.trim()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend code.');
    }
  }

  return (
    <div className="min-h-screen bg-[#F9F2E9] text-[#2F4534]">
      <div className="mx-auto flex min-h-screen max-w-[1040px] flex-col justify-center px-5 py-12 sm:px-8">
        <div className="mb-8 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 text-[#2F4534]">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2F4534] text-[#F9F2E9]">
              <Snowflake className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <span className="text-[16px] font-semibold tracking-tight">FrostLink</span>
          </Link>
          <Link href="/login" className="text-sm font-medium text-[#5E755F] hover:text-[#2F4534]">
            Already registered? <span className="font-semibold text-[#2F4534]">Sign in →</span>
          </Link>
        </div>

        <div className="rounded-[26px] border border-[#C9D6C3] bg-white p-6 sm:p-10">
          <p className="text-[11px] font-medium tracking-[0.3em] text-[#5E755F] uppercase">
            Role-based registration
          </p>
          <h1 className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-[#2F4534] sm:text-[34px]">
            Create your FrostLink account
          </h1>
          <p className="mt-1 text-sm text-[#5E755F]">
            Choose your operational role. Platform Administrator accounts are invite-only and cannot
            be self-registered.
          </p>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#EAC4C4] bg-[#FDF6F6] p-3.5 text-sm text-[#A62626]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {verifyStep ? (
            <form onSubmit={handleConfirmCode} className="mt-7 space-y-5">
              {verifyNotice && (
                <div className="rounded-2xl border border-[#C9D6C3] bg-[#F6F8F3] p-3.5 text-sm text-[#2F4534]">
                  {verifyNotice}
                </div>
              )}
              <div>
                <label htmlFor="su-code" className="mb-1.5 block text-xs font-medium text-[#2F4534]">
                  6-digit email verification code
                </label>
                <input
                  id="su-code"
                  required
                  inputMode="numeric"
                  value={verifyCode}
                  onChange={(e) => setVerifyCode(e.target.value)}
                  placeholder="123456"
                  className="min-h-[46px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534] sm:max-w-sm"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-[#2F4534] px-6 text-sm font-semibold text-[#F9F2E9] transition-colors hover:bg-[#3E5A44] disabled:opacity-50"
                >
                  {busy ? 'Verifying...' : 'Verify email & continue'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleResendCode}
                  className="text-sm font-medium text-[#5E755F] underline underline-offset-4 hover:text-[#2F4534]"
                >
                  Resend code
                </button>
              </div>
            </form>
          ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-6">
            {/* Role selection cards (Admin is invite-only; unlocks for verified Super Admin email) */}
            <div>
              <div className="mb-2.5 text-xs font-semibold text-[#2F4534]">Select your role</div>
              <div className={`grid grid-cols-1 gap-3 ${isSuperAdminEmail ? 'md:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'}`}>
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.Icon;
                  const active = role === opt.role;
                  return (
                    <button
                      key={opt.role}
                      type="button"
                      onClick={() => {
                        setRole(opt.role);
                        setScopeId(
                          opt.role === 'COLLECTION_COORDINATOR'
                            ? 'pt-central'
                            : opt.role === 'SHELTER_COORDINATOR'
                              ? 'sh-north'
                              : '',
                        );
                      }}
                      className={`rounded-[18px] border p-4 text-left transition-all ${
                        active
                          ? 'border-[#2F4534] bg-[#2F4534] text-[#F9F2E9]'
                          : 'border-[#D4DFCE] bg-[#F9F2E9]/50 text-[#2F4534] hover:border-[#2F4534]/50'
                      }`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                      <div className="mt-3 text-sm font-semibold">{opt.title}</div>
                      <p
                        className={`mt-1 text-xs leading-relaxed ${
                          active ? 'text-[#D3E0CF]' : 'text-[#5E755F]'
                        }`}
                      >
                        {opt.desc}
                      </p>
                    </button>
                  );
                })}
                {isSuperAdminEmail && (
                  <button
                    type="button"
                    onClick={() => {
                      setRole('ADMIN');
                      setScopeId('');
                    }}
                    className={`rounded-[18px] border p-4 text-left transition-all ${
                      role === 'ADMIN'
                        ? 'border-[#2F4534] bg-[#2F4534] text-[#F9F2E9]'
                        : 'border-[#D4DFCE] bg-[#F9F2E9]/50 text-[#2F4534] hover:border-[#2F4534]/50'
                    }`}
                  >
                    <ShieldCheck className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                    <div className="mt-3 text-sm font-semibold">Platform Administrator</div>
                    <p
                      className={`mt-1 text-xs leading-relaxed ${
                        role === 'ADMIN' ? 'text-[#D3E0CF]' : 'text-[#5E755F]'
                      }`}
                    >
                      Full platform control, user role management, and audit visibility.
                    </p>
                  </button>
                )}
              </div>
              {isSuperAdminEmail && (
                <p className="mt-2 text-xs font-medium text-[#2F4534]">
                  Super Admin email recognized — your account will receive Platform Administrator access after email verification.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="su-name" className="mb-1.5 block text-xs font-medium text-[#2F4534]">
                  Full name
                </label>
                <input
                  id="su-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Priya Rao"
                  className="min-h-[46px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
                />
              </div>
              <div>
                <label htmlFor="su-email" className="mb-1.5 block text-xs font-medium text-[#2F4534]">
                  Email address
                </label>
                <input
                  id="su-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya@example.org"
                  className="min-h-[46px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
                />
              </div>
              <div>
                <label htmlFor="su-phone" className="mb-1.5 block text-xs font-medium text-[#2F4534]">
                  Phone number (optional)
                </label>
                <input
                  id="su-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98000 00000"
                  className="min-h-[46px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
                />
              </div>
              <div>
                <label htmlFor="su-pw" className="mb-1.5 block text-xs font-medium text-[#2F4534]">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="su-pw"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="min-h-[46px] w-full rounded-full border border-[#C9D6C3] bg-white pl-4 pr-11 text-sm text-[#2F4534]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#5E755F] hover:text-[#2F4534]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="su-cpw" className="mb-1.5 block text-xs font-medium text-[#2F4534]">
                  Confirm password
                </label>
                <input
                  id="su-cpw"
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className={`min-h-[46px] w-full rounded-full border bg-white px-4 text-sm text-[#2F4534] ${
                    confirmPassword.length > 0 && !passwordsMatch
                      ? 'border-[#D98A8A]'
                      : 'border-[#C9D6C3]'
                  }`}
                />
                {confirmPassword.length > 0 && !passwordsMatch && (
                  <p className="mt-1 pl-3 text-[11px] font-medium text-[#A62626]">
                    Passwords do not match.
                  </p>
                )}
              </div>
            </div>

            {/* Live password strength meter */}
            <div className="rounded-2xl border border-[#DCE5D7] bg-[#F6F8F3] p-4">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="text-[#2F4534]">Password strength</span>
                <span
                  className={
                    isStrongPassword
                      ? 'text-[#267A59]'
                      : passedCount >= 3
                        ? 'text-[#9A5B13]'
                        : 'text-[#5E755F]'
                  }
                >
                  {password.length === 0
                    ? 'Enter a password'
                    : isStrongPassword
                      ? 'Strong'
                      : passedCount >= 3
                        ? 'Medium'
                        : 'Weak'}
                </span>
              </div>
              <div className="mt-2 flex gap-1.5">
                {passwordChecks.map((check, idx) => (
                  <span
                    key={check.label}
                    className={`h-1.5 flex-1 rounded-full transition-colors ${
                      idx < passedCount
                        ? isStrongPassword
                          ? 'bg-[#267A59]'
                          : passedCount >= 3
                            ? 'bg-[#B97724]'
                            : 'bg-[#C96B6B]'
                        : 'bg-[#DCE5D7]'
                    }`}
                  />
                ))}
              </div>
              <ul className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {passwordChecks.map((check) => (
                  <li
                    key={check.label}
                    className={`flex items-center gap-1.5 text-[11px] ${
                      check.ok ? 'font-medium text-[#267A59]' : 'text-[#5E755F]'
                    }`}
                  >
                    <Check
                      className={`h-3.5 w-3.5 ${check.ok ? 'opacity-100' : 'opacity-30'}`}
                      aria-hidden="true"
                    />
                    {check.label}
                  </li>
                ))}
              </ul>
            </div>

            {(role === 'COLLECTION_COORDINATOR' || role === 'SHELTER_COORDINATOR') && (
              <div>
                <label htmlFor="su-scope" className="mb-1.5 block text-xs font-medium text-[#2F4534]">
                  {role === 'COLLECTION_COORDINATOR'
                    ? 'Assigned collection point'
                    : 'Assigned shelter'}
                </label>
                <select
                  id="su-scope"
                  value={scopeId}
                  onChange={(e) => setScopeId(e.target.value)}
                  className="min-h-[46px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534] sm:max-w-sm"
                >
                  {role === 'COLLECTION_COORDINATOR' ? (
                    <>
                      <option value="pt-central">Central Hub (Demo)</option>
                      <option value="pt-east">Eastside Community Hall (Demo)</option>
                      <option value="pt-south">South Library Annex (Demo)</option>
                    </>
                  ) : (
                    <>
                      <option value="sh-north">Northgate Night Shelter (Demo)</option>
                      <option value="sh-harbor">Harborview Family Refuge (Demo)</option>
                      <option value="sh-civic">Civic Hall Winter Warmth (Demo)</option>
                    </>
                  )}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2F4534] px-6 text-sm font-semibold text-[#F9F2E9] transition-colors hover:bg-[#3E5A44] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto sm:min-w-[240px]"
            >
              {busy ? 'Creating account...' : 'Create account'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
