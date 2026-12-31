import { apiGet } from './client';
import type { MetricData } from '@/components/types';

export const metricsApi = {
  fetch: (unique_key: string, period: string) =>
    apiGet<{ metrics: MetricData[] }>(`metric/${unique_key}/${period}`),
};
