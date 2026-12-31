import { RotateCw } from 'lucide-react';
import { useTranslation } from '@/i18n';
import { Button } from './ui/button';

export default function RefreshMetrics({ onRefresh }: { onRefresh: () => void }) {
  const { t } = useTranslation();
  return (
    <Button variant="outline" size="icon" className="h-8 w-8" onClick={onRefresh} aria-label={t('refreshmetric')} title={t('refreshmetric')}>
      <RotateCw className="h-4 w-4" />
    </Button>
  );
}
