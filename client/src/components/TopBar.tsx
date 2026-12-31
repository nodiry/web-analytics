import { Github } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import LangOption from './LangOption';
import { APP, COMPANY, COMPANY_URL, LOGO, REPO } from "@/brand";


export default function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className="h-14 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-screen-xl items-center justify-between gap-2 px-4">
        <a href="/" className="flex min-w-0 items-center gap-2">
          <img src={LOGO} alt="" className="h-7 w-7 shrink-0" />
          <span className="truncate text-sm font-bold tracking-tight">
            {COMPANY ? (
              <>
                {COMPANY} <span className="font-medium text-muted-foreground">{APP}</span>
              </>
            ) : (
              APP
            )}
          </span>
        </a>
        <div className="flex shrink-0 items-center gap-1">
          {children}
          <LangOption />
          {REPO && (
            <Button variant="ghost" size="sm" asChild>
              <a href={REPO} target="_blank" rel="noreferrer" className="flex items-center gap-1.5">
                <Github className="h-4 w-4" />
                <span className="hidden sm:inline">GitHub</span>
              </a>
            </Button>
          )}
          {COMPANY_URL && (
            <Button variant="ghost" size="sm" asChild>
              <a href={COMPANY_URL}>
                {new URL(COMPANY_URL).host}
              </a>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
