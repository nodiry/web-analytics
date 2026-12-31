import { apiDelete, apiGet, apiPost, apiPut } from './client';
import type { Website } from '@/components/types';

interface WebsiteResponse { website: Website }

export const websiteApi = {
  list: () => apiGet<{ web: Website[] }>('web/'),
  create: (url: string, desc: string) => apiPost<WebsiteResponse>('web/', { url, desc }),
  update: (unique_key: string, url: string, desc: string) =>
    apiPut<WebsiteResponse>('web/', { unique_key, url, desc }),
  renew: (unique_key: string) => apiPut<WebsiteResponse>('web/renew', { unique_key }),
  delete: (unique_key: string) => apiDelete<void>('web/', { unique_key }),
};
