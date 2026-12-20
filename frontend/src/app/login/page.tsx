'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  EyeOff,
  HeartHandshake,
  Home,
  ShieldCheck,
  Snowflake,
  Warehouse,
} from 'lucide-react';
import { api, ApiError, SESSION_STORAGE_KEY } from '../../lib/api';
import { cognitoRefreshSession, cognitoSignIn, isCognitoConfigured } from '../../lib/cognito';
import { getSessionCookie, rotateSession } from '../../lib/session';

const DEMO_ACCOUNTS = [
  { label: 'Volunteer', name: 'Asha Patel', email: 'asha@frostlink.demo', Icon: HeartHandshake },
  { label: 'Collection Coord.', name: 'Meera Nair', email: 'meera@frostlink.demo', Icon: Warehouse },
  { label: 'Shelter Coord.', name: 'Rohan Verma', email: 'rohan@frostlink.demo', Icon: Home },
  { label: 'Admin', name: 'System Admin', email: 'admin@frostlink.demo', Icon: ShieldCheck },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const useCognito = isCognitoConfigured();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const existingToken = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (existingToken) {
      const sid = getSessionCookie() ?? rotateSession();
      router.replace(`/console?sid=${encodeURIComponent(sid)}`);
      return;
    }
    if (useCognito) {
      cognitoRefreshSession().then((refreshed) => {
        if (refreshed) {
          window.localStorage.setItem(SESSION_STORAGE_KEY, refreshed);
          const sid = getSessionCookie() ?? rotateSession();
          router.replace(`/console?sid=${encodeURIComponent(sid)}`);
        }
      });
    }
  }, [router, useCognito]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (useCognito) {
        const res = await cognitoSignIn(email.trim(), password);
        window.localStorage.setItem(SESSION_STORAGE_KEY, res.idToken);
      } else {
        const res = await api.login({ email: email.trim(), password });
        window.localStorage.setItem(SESSION_STORAGE_KEY, res.data.token);
      }
      const newSid = rotateSession();
      router.push(`/console?sid=${encodeURIComponent(newSid)}`);
    } catch (err) {
      setError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : 'Unable to sign in.',
      );
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword('frostlink-demo');
    setError(null);
  }

  return (
    <div className="min-h-screen bg-[#F9F2E9] text-[#2F4534]">
      <div className="mx-auto grid min-h-screen max-w-[1280px] grid-cols-1 lg:grid-cols-12">
        {/* Left editorial panel */}
        <div className="hidden flex-col justify-between bg-[linear-gradient(160deg,#2F4534_0%,#1D3222_100%)] p-12 text-[#F9F2E9] lg:col-span-5 lg:flex">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F9F2E9] text-[#2F4534]">
              <Snowflake className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <span className="text-[16px] font-semibold tracking-tight">FrostLink</span>
          </Link>

          <div>
            <p className="text-[11px] font-medium tracking-[0.32em] text-[#B8CEB2] uppercase">
              Role-Based Access
            </p>
            <h1 className="mt-4 text-[40px] leading-[1.1] font-semibold tracking-[-0.03em]">
              One board, every{' '}
              <span className="font-serif-accent font-normal italic text-[#D2E4C9]">trusted</span>{' '}
              role.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#C9D8C4]">
              Your account role and assigned hub or shelter scope are enforced strictly by the
              backend—never just hidden buttons.
            </p>
          </div>

          <div className="text-xs text-[#A8BEA2]">
            Demo prototype · Production uses Amazon Cognito JWT authentication.
          </div>
        </div>

        {/* Right sign-in form */}
        <div className="flex flex-col justify-center px-5 py-12 sm:px-10 lg:col-span-7 lg:px-16">
          <div className="mx-auto w-full max-w-[440px]">
            <Link href="/" className="mb-8 inline-flex items-center gap-2 text-[#2F4534] lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2F4534] text-[#F9F2E9]">
                <Snowflake className="h-4 w-4" aria-hidden="true" />
              </div>
              <span className="font-semibold">FrostLink</span>
            </Link>

            <h2 className="text-[30px] font-semibold tracking-[-0.03em] text-[#2F4534]">
              Sign in
            </h2>
            <p className="mt-1 text-sm text-[#5E755F]">
              Access your FrostLink relief workspace.
            </p>

            {error && (
              <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#EAC4C4] bg-[#FDF6F6] p-3.5 text-sm text-[#A62626]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-[#2F4534]">
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@frostlink.demo"
                  className="min-h-[46px] w-full rounded-full border border-[#C9D6C3] bg-white px-4 text-sm text-[#2F4534]"
                />
              </div>
              <div>
                <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-[#2F4534]">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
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
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#2F4534] px-6 text-sm font-semibold text-[#F9F2E9] transition-colors hover:bg-[#3E5A44] disabled:opacity-60"
              >
                {busy ? 'Signing in...' : 'Sign in'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            {/* Quick-fill demo role accounts (only in local demo mode) */}
            {!useCognito && (
              <div className="mt-8 border-t border-[#C9D6C3] pt-6">
                <div className="mb-3 flex items-center justify-between text-[11px] font-medium tracking-wider text-[#5E755F] uppercase">
                  <span>Quick-fill demo accounts</span>
                  <span className="font-mono-code lowercase">pw: frostlink-demo</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map(({ label, name, email: demoEmail, Icon }) => (
                    <button
                      key={demoEmail}
                      type="button"
                      onClick={() => fillDemo(demoEmail)}
                      className="flex items-center gap-2.5 rounded-2xl border border-[#C9D6C3] bg-white/80 p-3 text-left transition-colors hover:border-[#2F4534] hover:bg-white"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8EFE4] text-[#2F4534]">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#2F4534]">{label}</div>
                        <div className="truncate text-[11px] text-[#5E755F]">{name}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <p className="mt-7 text-center text-sm text-[#5E755F]">
              New to FrostLink?{' '}
              <Link href="/signup" className="font-semibold text-[#2F4534] underline underline-offset-4">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
