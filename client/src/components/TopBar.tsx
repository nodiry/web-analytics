import { Github } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import LangOption from './LangOption';

const REPO = 'https://github.com/nodiry/web-analytics';

export default function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="h-14 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-screen-xl items-center justify-between gap-2 px-4">
        <a href="https://glasscube.uz" className="flex min-w-0 items-center gap-2">
          <img src="/favicon.png" alt="" className="h-7 w-7 shrink-0" />
          <span className="truncate text-sm font-bold tracking-tight">
            glasscube <span className="font-medium text-muted-foreground">Analytics</span>
          </span>
        </a>
        <div className="flex shrink-0 items-center gap-1">
          {children}
          <LangOption />
          <Button variant="ghost" size="sm" asChild>
            <a href={REPO} target="_blank" rel="noreferrer" className="flex items-center gap-1.5">
              <Github className="h-4 w-4" />
              <span className="hidden sm:inline">GitHub</span>
            </a>
          </Button>
          <Button variant="ghost" size="sm" asChild>
            <a href="https://glasscube.uz">glasscube.uz</a>
          </Button>
        </div>
      </div>
    </header>
  );
}
