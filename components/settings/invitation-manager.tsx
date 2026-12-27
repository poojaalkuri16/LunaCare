'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

interface InvitationSummary {
  id: string
  createdAt: string
  expiresAt: string
  usedAt: string | null
  revokedAt: string | null
  status: 'active' | 'used' | 'expired' | 'revoked'
}

interface NewInvitation {
  id: string
  code: string
  expiresAt: string
}

const statusLabels: Record<InvitationSummary['status'], string> = {
  active: 'Available',
  used: 'Used',
  expired: 'Expired',
  revoked: 'Revoked',
}

export function InvitationManager() {
  const [isOwner, setIsOwner] = useState(false)
  const [invitations, setInvitations] = useState<InvitationSummary[]>([])
  const [newInvitation, setNewInvitation] = useState<NewInvitation | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [open, setOpen] = useState(false)

  const loadInvitations = async () => {
    const response = await fetch('/api/invitations', { cache: 'no-store' })
    if (response.status === 401 || response.status === 403) {
      setIsOwner(false)
      return
    }
    if (response.status === 503) {
      return
    }
    if (!response.ok) throw new Error('Invitations could not be loaded.')
    const result = (await response.json()) as { invitations: InvitationSummary[] }
    setInvitations(result.invitations)
    setIsOwner(true)
  }

  useEffect(() => {
    loadInvitations()
      .catch(() => toast.error('Invitations could not be loaded. Please try again.'))
      .finally(() => setLoading(false))
  }, [])

  const createInvitation = async () => {
    if (creating) return
    setCreating(true)
    try {
      const response = await fetch('/api/invitations', { method: 'POST' })
      if (!response.ok) {
        const result = (await response.json()) as { error?: string }
        throw new Error(result.error ?? 'An invitation could not be created.')
      }
      const created = (await response.json()) as NewInvitation
      setNewInvitation(created)
      await loadInvitations()
      toast.success('Invitation created')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'An invitation could not be created.')
    } finally {
      setCreating(false)
    }
  }

  const revokeInvitation = async (id: string) => {
    if (revokingId) return
    setRevokingId(id)
    try {
      const response = await fetch(`/api/invitations?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
      if (!response.ok) {
        const result = (await response.json()) as { error?: string }
        throw new Error(result.error ?? 'The invitation could not be revoked.')
      }
      setNewInvitation((current) => (current?.id === id ? null : current))
      await loadInvitations()
      toast.success('Invitation revoked')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'The invitation could not be revoked.')
    } finally {
      setRevokingId(null)
    }
  }

  if (loading || !isOwner) return null

  return (
    <Card className="rounded-[1.9rem] border border-border/70 ring-0 [--card-spacing:1.25rem]">
      <CardHeader>
        <p className="eyebrow">Owner tools</p>
        <CardTitle className="display text-2xl font-medium">Invitations</CardTitle>
        <CardDescription>Create and manage private, single-use invitations.</CardDescription>
      </CardHeader>
      <CardContent>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button className="w-fit rounded-full" />}>Manage Invitations</DialogTrigger>
          <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
            <DialogHeader>
              <DialogTitle className="display text-2xl font-medium">Manage invitations</DialogTitle>
              <DialogDescription>Create single-use invitations that expire after seven days.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button className="w-fit shrink-0 rounded-full" onClick={createInvitation} disabled={creating}>
                  {creating ? 'Creating…' : 'Create invitation'}
                </Button>
                {newInvitation && (
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <label htmlFor="new-invitation-code" className="text-xs text-muted-foreground">
                      Copy this code now. It will not be shown again.
                    </label>
                    <Input
                      id="new-invitation-code"
                      value={newInvitation.code}
                      readOnly
                      onFocus={(event) => event.currentTarget.select()}
                      className="h-10 rounded-xl font-mono text-sm"
                    />
                  </div>
                )}
              </div>
              {invitations.length > 0 ? (
                <ul className="divide-y divide-border/70">
                  {invitations.map((invitation) => (
                    <li
                      key={invitation.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0"
                    >
                      <div>
                        <p className="text-sm font-medium">{statusLabels[invitation.status]}</p>
                        <p className="text-xs text-muted-foreground">
                          Created {new Date(invitation.createdAt).toLocaleDateString()} · Expires{' '}
                          {new Date(invitation.expiresAt).toLocaleDateString()}
                        </p>
                      </div>
                      {invitation.status === 'active' && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-full bg-card"
                          disabled={revokingId !== null}
                          onClick={() => revokeInvitation(invitation.id)}
                        >
                          {revokingId === invitation.id ? 'Revoking…' : 'Revoke'}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-2xl bg-beige/55 px-4 py-3 text-sm text-muted-foreground">
                  No invitations yet.
                </p>
              )}
            </div>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" className="rounded-full bg-card" />}>
                Close
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
