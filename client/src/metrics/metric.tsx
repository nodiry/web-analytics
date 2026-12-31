import { useCallback, useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import NavBar from '@/components/NavBar';
import { Toaster } from '@/components/ui/sonner';
import VisitsChart from '@/components/visitChart';
import DeviceStatsChart from '@/components/devStatsChart';
import ReferrersChart from '@/components/referrers';
import AvgLoadTimeChart from '@/components/avgLoadTime';
import PagesChart from '@/components/pageChart';
import BounceRateChart from '@/components/bounceRate';
import SessionDurationChart from '@/components/sessionChart';
import GeoDistro from '@/components/geoDistro';
import Info from '@/components/info';
import UpdateWebsiteDetails from '@/components/updatewebsite';
import RefreshMetrics from '@/components/refresh';
import CodeGuide from '@/components/code';
import DeleteWebsite from '@/components/delete';
import { StatCard } from '@/components/webcard';
import Loading from '@/components/Loading';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useTranslation } from '@/i18n';
import { ApiError } from '@/api/client';
import { metricsApi } from '@/api/metrics';
import { websiteApi } from '@/api/websites';
import type { MetricData, Website } from '@/components/types';
import { ArrowUpRight } from 'lucide-react';

function fSD(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export default function Metric() {
  const { id, period = '1' } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [metrics, setMetrics] = useState<MetricData[]>([]);
  const [website, setWebsite] = useState<Website | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMetrics = useCallback(async () => {
    if (!id) return;
    const [{ metrics }, { web }] = await Promise.all([metricsApi.fetch(id, period), websiteApi.list()]);
    localStorage.setItem('web', JSON.stringify(web));
    setWebsite(web.find((w) => w.unique_key === id) ?? null);
    setMetrics(metrics);
    setLoading(false);
  }, [id, period]);

  useEffect(() => {
    loadMetrics().catch((e) => {
      if (e instanceof ApiError && e.status === 404) navigate('/dashboard', { replace: true });
    });
  }, [loadMetrics, navigate]);

  const handlePeriodChange = (val: string) => {
    if (val) navigate(`/metrics/${id}/${val}`);
  };

  if (loading) return <><NavBar /><Loading /></>;

  const periodLabel = [
    { v: '1', label: t('day') },
    { v: '2', label: t('week') },
    { v: '3', label: t('month') },
    { v: '4', label: t('all') },
  ];

  return (
    <div className="min-h-screen bg-background">
      <NavBar />

      <main className="max-w-7xl mx-auto px-4 pt-20 pb-16 space-y-6">
        {/* Page header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href={website?.url?.startsWith('http') ? website.url : `https://${website?.url}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xl font-bold hover:text-primary transition-colors flex items-center gap-1.5 truncate"
            >
              {website?.url?.replace(/^https?:\/\//, '')}
              <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </a>
            {website && (
              <Info
                date={website.created_at}
                url={website.url}
                desc={website.desc ?? ''}
              />
            )}
          </div>

          {/* Action toolbar */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {website?.unique_key && <CodeGuide unique_key={website.unique_key} />}
            {website?.unique_key && <RefreshMetrics onRefresh={loadMetrics} />}
            {website && <UpdateWebsiteDetails website={website} />}
            {website?.unique_key && <DeleteWebsite unique_key={website.unique_key} />}
          </div>
        </div>

        {/* Period selector */}
        <div>
          <ToggleGroup
            type="single"
            value={period}
            onValueChange={handlePeriodChange}
            className="h-9"
          >
            {periodLabel.map(({ v, label }) => (
              <ToggleGroupItem key={v} value={v} variant="outline" className="text-xs px-3">
                {label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        {/* Stat cards */}
        {website && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard title={t('totalvisits')}  value={website.stats.total_visits.toLocaleString()} />
            <StatCard title={t('uniquevisits')} value={website.stats.unique_visitors.toLocaleString()} />
            <StatCard title={t('bouncerate')}   value={`${website.stats.bounce_rate.toFixed(1)}%`} />
            <StatCard title={t('avgses')}        value={fSD(website.stats.avg_session_duration)} />
          </div>
        )}

        {/* Charts */}
        {metrics.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <VisitsChart metrics={metrics} />
            <DeviceStatsChart metrics={metrics} />
            <BounceRateChart metrics={metrics} />
            <SessionDurationChart metrics={metrics} />
            <AvgLoadTimeChart metrics={metrics} />
            <GeoDistro metrics={metrics} />
            <PagesChart metrics={metrics} />
            <ReferrersChart metrics={metrics} />
          </div>
        ) : (
          <div className="flex items-center justify-center py-20 rounded-xl border-2 border-dashed border-border">
            <p className="text-sm text-muted-foreground">{t('nometricmes')}</p>
          </div>
        )}
      </main>

      <Toaster />
    </div>
  );
}
