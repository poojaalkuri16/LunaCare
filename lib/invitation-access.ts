export function isConfiguredInvitationOwner(userId: string, configuredOwnerId: string | undefined): boolean {
  return Boolean(configuredOwnerId && userId && userId === configuredOwnerId)
}
