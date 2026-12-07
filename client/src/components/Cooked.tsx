import { useTranslation } from '@/i18n';
import { COOKED } from '@/i18n/kitchen';

export default function Cooked() {
  const { lang } = useTranslation();
  const [before, after] = COOKED[lang];
  return (
    <footer className="px-6 pb-8 pt-4 text-center text-xs text-muted-foreground">
      {before}
      <a
        href="https://github.com/nodiry"
        target="_blank"
        rel="noreferrer"
        className="text-foreground underline underline-offset-4"
      >
        Nodiry
      </a>
      {after}
    </footer>
  );
}
