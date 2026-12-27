'use client'

import { Info, Lock, LogOut, Menu, MoonStar } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CelebrationOverlay } from '@/components/celebration-overlay'
import { Brand } from '@/components/common'
import { MOBILE_PRIMARY_ITEMS, MORE_ITEMS, NAV_ITEMS } from '@/components/nav-config'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { authClient } from '@/lib/auth-client'
import { getCycleInfo } from '@/lib/health'
import { signOutAfterFlush } from '@/lib/sign-out'
import { useLuna } from '@/lib/store'
import { cn } from '@/lib/utils'

function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

function SampleBanner({ onRemove }: { onRemove: () => void }) {
  return (
    <div className="no-print flex flex-col gap-2.5 rounded-2xl border border-lavender/40 bg-lavender-soft/60 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2 leading-relaxed text-foreground/85">
        <Info className="mt-0.5 size-4 shrink-0 text-plum" />
        <span>
          <span className="font-medium text-foreground">Sample data is loaded.</span> Clearly labelled demo records help you
          explore LunaCare — remove them whenever you like.
        </span>
      </p>
      <Button variant="outline" size="sm" onClick={onRemove} className="shrink-0 self-start bg-card sm:self-auto">
        Remove sample data
      </Button>
    </div>
  )
}

export function AppShell({ children }: { children: ReactNode }) {
  const { data, account, flushSave, removeSampleData } = useLuna()
  const pathname = usePathname()
  const router = useRouter()
  const [moreOpen, setMoreOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const cycle = getCycleInfo(data)
  const currentItem = NAV_ITEMS.find((item) => isActivePath(pathname, item.href))

  const handleSignOut = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      const outcome = await signOutAfterFlush(flushSave, () => authClient.signOut(), () => {
        router.replace('/sign-in')
        router.refresh()
      })
      if (outcome === 'sign-out-failed') toast.error('LunaCare could not close your session. Please try again.')
    } catch {
      toast.error('LunaCare could not close your session. Please try again.')
    } finally {
      setSigningOut(false)
      setMoreOpen(false)
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border/70 bg-sidebar lg:flex">
        <div className="px-6 pb-6 pt-7">
          <Brand href="/" />
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Understand your body. Embrace your rhythm.</p>
        </div>
        <nav aria-label="Sections" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 pb-4">
          {NAV_ITEMS.map((item) => {
            const active = isActivePath(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-all duration-300',
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-foreground/70 hover:bg-sidebar-accent hover:text-foreground',
                )}
              >
                <item.icon className="size-[18px] shrink-0" />
                <span className="font-medium">{item.label}</span>
              </Link>
            )
          })}
        </nav>
        <div className="px-3 pb-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-sidebar-border bg-card/70 p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush text-sm font-semibold text-plum">
                {(data.profile.name || account.name || 'L').slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{data.profile.name || 'You'}</p>
                <p className="truncate text-xs text-muted-foreground">{account.email}</p>
              </div>
            </div>
            <p className="flex items-start gap-1.5 text-[0.7rem] leading-relaxed text-muted-foreground">
              <Lock className="mt-0.5 size-3 shrink-0" />
              {cycle.hasData && cycle.cycleDay
                ? `Cycle day ${cycle.cycleDay} · saved to your account`
                : 'Private to your account, synced across devices.'}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSignOut}
              disabled={signingOut}
              className="w-full justify-center rounded-full bg-card"
            >
              <LogOut data-icon="inline-start" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-border/60 bg-background/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Brand href="/" small />
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted"
          aria-label="Open all sections"
        >
          {currentItem && <span className="text-muted-foreground">{currentItem.mobileLabel}</span>}
          <Menu className="size-4" />
        </button>
      </header>

      <main id="main" className="lg:pl-64">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-8">
          {data.sampleLoaded && <SampleBanner onRemove={removeSampleData} />}
          {children}
        </div>
      </main>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Primary"
        className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-border/70 bg-background/92 backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 px-2 pb-[env(safe-area-inset-bottom)]">
          {MOBILE_PRIMARY_ITEMS.map((item) => {
            const active = isActivePath(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-[0.68rem] font-medium transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span
                  className={cn(
                    'grid size-8 place-items-center rounded-full transition-colors',
                    active ? 'bg-primary text-primary-foreground' : 'bg-transparent',
                  )}
                >
                  <item.icon className="size-[18px]" />
                </span>
                {item.mobileLabel}
              </Link>
            )
          })}
        </div>
      </nav>

      {/* More sheet */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="right" className="w-[88%] gap-0 p-0 sm:max-w-sm">
          <SheetHeader className="border-b border-border/70 px-5 pb-4 pt-5">
            <SheetTitle className="display text-2xl font-medium">Your wellness space</SheetTitle>
            <SheetDescription className="text-sm">
              Every section of LunaCare, in one place.
            </SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
            {NAV_ITEMS.map((item) => {
              const active = isActivePath(pathname, item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMoreOpen(false)}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl px-3 py-3 transition-colors',
                    active ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
                  )}
                >
                  <span
                    className={cn(
                      'grid size-9 shrink-0 place-items-center rounded-xl',
                      active ? 'bg-primary-foreground/15' : 'bg-muted text-foreground/75',
                    )}
                  >
                    <item.icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{item.label}</span>
                    <span className={cn('block truncate text-xs', active ? 'text-primary-foreground/75' : 'text-muted-foreground')}>
                      {item.description}
                    </span>
                  </span>
                </Link>
              )
            })}
          </div>
          <div className="flex flex-col gap-3 border-t border-border/70 px-5 py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{data.profile.name || 'You'}</p>
                <p className="truncate text-xs text-muted-foreground">{account.email}</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                disabled={signingOut}
                className="shrink-0 rounded-full bg-card"
              >
                <LogOut data-icon="inline-start" />
                {signingOut ? 'Signing out…' : 'Sign out'}
              </Button>
            </div>
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
              <MoonStar className="mt-0.5 size-3.5 shrink-0" />
              LunaCare is a personal wellness journal, not a medical device. Your records sync privately to your
              account.
            </p>
          </div>
        </SheetContent>
      </Sheet>

      <CelebrationOverlay />
    </div>
  )
}
