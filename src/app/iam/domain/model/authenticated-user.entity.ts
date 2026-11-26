export class AuthenticatedUser {
  constructor(
    public readonly id: number,
    public readonly email: string,
    public readonly fullName: string,
    public readonly token: string,
    public readonly roles: string[] = [],
    public readonly workspaceId?: number,
    public readonly atRisk = false,
    public readonly passwordExpired = false,
    public readonly securityStatus = 'OK',
    public readonly twoFactorRequired = false
  ) {}
}
