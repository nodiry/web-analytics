import { useTranslation } from '@/i18n';
import { COOKED } from '@/i18n/kitchen';
import { COMPANY, COMPANY_URL } from '@/brand';

export default function Cooked() {
  const { lang } = useTranslation();
  const [before, after] = COOKED[lang];
  if (!COMPANY) return null;
  return (
    <footer className="px-6 pb-8 pt-4 text-center text-xs text-muted-foreground">
      {before}
      {COMPANY_URL ? (
        <a href={COMPANY_URL} className="text-foreground underline underline-offset-4">
          {COMPANY}
        </a>
      ) : (
        COMPANY
      )}
      {after}
    </footer>
  );
}
