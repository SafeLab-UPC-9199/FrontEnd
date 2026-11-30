export interface SignInRequest {
  email: string;
  password: string;
  totpCode?: string;
  backupCode?: string;
}

export interface SignInResponse {
  id: number;
  username: string;
  token: string;
  roles: string[];
  workspaceId?: number;
  twoFactorRequired?: boolean;
  atRisk?: boolean;
  passwordExpired?: boolean;
  securityStatus?: string;
}

export interface SignUpRequest {
  email: string;
  password: string;
  fullName: string;
  roles: string[];
}

export interface SignUpResponse {
  id: number;
  email: string;
  fullName: string;
  roles: string[];
  confirmed?: boolean;
}
