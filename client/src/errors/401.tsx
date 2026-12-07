import TopBar from '../components/TopBar';
import NavBar from '../components/NavBar';
import { useTranslation } from '@/i18n';

export default function Unauthorized() {
  const { t } = useTranslation();
  const user = localStorage.getItem('user');

  return (
    <div className="min-h-dvh bg-background flex flex-col">
      {user ? <NavBar /> : <div className="fixed top-0 inset-x-0 z-50"><TopBar /></div>}
      <div className="flex flex-col items-center justify-center flex-1 gap-4 pt-16">
        <p className="text-8xl font-bold text-destructive/70">401</p>
        <p className="text-xl text-muted-foreground">{t('NotAuthorized')}</p>
      </div>
    </div>
  );
}
