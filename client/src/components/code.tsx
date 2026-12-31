import { Code, Clipboard } from 'lucide-react';
import { toast } from 'sonner';
import { embedCode } from '@/config';
import { useTranslation } from '@/i18n';
import { Button } from './ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from './ui/dialog';

interface Props { unique_key: string }

export default function CodeGuide({ unique_key }: Props) {
  const { t } = useTranslation();
  const code = embedCode(unique_key);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" className="h-8 w-8" aria-label={t('integration')} title={t('integration')}>
          <Code className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('integration')}</DialogTitle>
          <DialogDescription>{t('integrationmes')}</DialogDescription>
        </DialogHeader>
        <pre className="rounded-lg bg-black/80 p-4 font-mono text-xs leading-5 text-emerald-400 whitespace-pre-wrap break-all">{code}</pre>
        <Button
          variant="outline"
          size="sm"
          className="justify-self-end gap-1.5"
          onClick={() => { void navigator.clipboard.writeText(code); toast.success(t('copied')); }}
        >
          <Clipboard className="h-4 w-4" /> {t('copy')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
