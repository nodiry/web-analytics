import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { BarChart3, Loader2, Mail } from 'lucide-react';
import { authApi } from '@/api/auth';
import { errorKey } from '@/api/client';
import TopBar from '@/components/TopBar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/i18n';
import type { TranslationKeys } from '@/i18n/locales/ko';

const DIGITS = [0, 1, 2, 3, 4, 5];

export default function AuthPage({ signUp = false }: { signUp?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [ticket, setTicket] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<TranslationKeys | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setLoading(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorKey(e));
      setCode('');
    } finally {
      setLoading(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      const address = email.trim();
      setTicket((await (signUp ? authApi.signUp(address, username.trim()) : authApi.signIn(address))).ticket);
    });

  const verify = (value: string) =>
    run(async () => {
      const { user, web } = await authApi.verify(ticket, value);
      localStorage.setItem('user', JSON.stringify(user));
      localStorage.setItem('web', JSON.stringify(web));
      navigate('/dashboard');
    });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void (ticket ? verify(code) : sendCode());
  };

  const [title, subtitle] = ticket
    ? [t('checkemail'), null]
    : signUp
      ? [t('createaccount'), t('signupsub')]
      : [t('welcomeback'), t('signinsub')];

  return (
    <div className="min-h-dvh flex flex-col bg-background">
      <TopBar />
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full max-w-sm"
        >
          <div className="flex flex-col items-center text-center mb-8">
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
              <BarChart3 className="h-6 w-6 text-primary" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
          </div>

          <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card shadow-sm p-6 space-y-5">
            {error && <p role="alert" className="text-sm text-destructive text-center">{t(error)}</p>}

            {ticket ? (
              <>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                  <Mail className="h-4 w-4 text-primary shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs text-muted-foreground">{t('codesentto')}</p>
                    <p className="text-sm font-medium truncate">{email}</p>
                  </div>
                </div>
                <div className="flex justify-center">
                  <InputOTP maxLength={DIGITS.length} value={code} onChange={setCode} onComplete={verify} disabled={loading} autoFocus>
                    <InputOTPGroup>
                      {DIGITS.map((i) => <InputOTPSlot key={i} index={i} />)}
                    </InputOTPGroup>
                  </InputOTP>
                </div>
              </>
            ) : (
              <>
                {signUp && (
                  <div className="space-y-1.5">
                    <Label htmlFor="username">{t('username')}</Label>
                    <Input
                      id="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      pattern="[A-Za-z][A-Za-z0-9_]{2,19}"
                      title={t('usernamerule')}
                      placeholder="johndoe"
                      required
                    />
                    <p className="text-xs text-muted-foreground">{t('usernamerule')}</p>
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="email">{t('email')}</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    placeholder="you@example.com"
                    required
                  />
                </div>
              </>
            )}

            <Button type="submit" className="w-full" disabled={loading || (!!ticket && code.length < DIGITS.length)}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : t(ticket ? 'verify' : 'sendcode')}
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              {ticket ? (
                <button type="button" onClick={() => { setTicket(''); setCode(''); setError(null); }} className="text-primary hover:underline">
                  {t('changeemail')}
                </button>
              ) : signUp ? (
                <>{t('haveaccount')} <Link to="/auth/signin" className="text-primary hover:underline">{t('signin')}</Link></>
              ) : (
                <Link to="/auth/signup" className="text-primary hover:underline">{t('createaccount')}</Link>
              )}
            </p>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
