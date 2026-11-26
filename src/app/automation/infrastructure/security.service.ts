import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface SecurityStatusDto {
  twoFactorEnabled: boolean;
  atRisk: boolean;
  passwordExpired: boolean;
  securityStatus: string;
  failedAttempts: number;
  lockedUntil?: string;
  activeSessionsCount: number;
}

export interface TwoFactorSetupDto {
  secret: string;
  otpauthUri: string;
}

export interface TwoFactorEnableDto {
  enabled: boolean;
  backupCodes: string[];
}

export interface SecuritySessionDto {
  sessionId: string;
  ipAddress: string;
  userAgent: string;
  location: string;
  createdAt: string;
  lastActivityAt: string;
  current: boolean;
}

export interface AuditTrailEntryDto {
  id: number | string;
  action: string;
  targetType: string;
  targetId: string;
  previousState: string;
  newState: string;
  actor: string;
  organizationId?: number;
  ipAddress?: string;
  details?: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class SecurityService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.platformProviderApiBaseUrl;

  getStatus(): Observable<SecurityStatusDto> {
    return this.http.get<SecurityStatusDto>(`${this.baseUrl}/api/v1/security/status`);
  }

  setupTwoFactor(): Observable<TwoFactorSetupDto> {
    return this.http.post<TwoFactorSetupDto>(`${this.baseUrl}/api/v1/security/2fa/setup`, {});
  }

  enableTwoFactor(code: string): Observable<TwoFactorEnableDto> {
    return this.http.post<TwoFactorEnableDto>(`${this.baseUrl}/api/v1/security/2fa/enable`, { code });
  }

  disableTwoFactor(payload: { password?: string; code?: string }): Observable<{ enabled: boolean }> {
    return this.http.post<{ enabled: boolean }>(`${this.baseUrl}/api/v1/security/2fa/disable`, payload);
  }

  regenerateBackupCodes(): Observable<{ backupCodes: string[] }> {
    return this.http.post<{ backupCodes: string[] }>(`${this.baseUrl}/api/v1/security/2fa/backup-codes`, {});
  }

  getSessions(): Observable<SecuritySessionDto[]> {
    return this.http.get<SecuritySessionDto[]>(`${this.baseUrl}/api/v1/security/sessions`);
  }

  revokeSession(sessionId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/api/v1/security/sessions/${encodeURIComponent(sessionId)}`);
  }

  getAuditTrails(user?: string): Observable<AuditTrailEntryDto[]> {
    let params = new HttpParams();
    if (user) {
      params = params.set('user', user);
    }
    return this.http.get<AuditTrailEntryDto[]>(`${this.baseUrl}/api/v1/audit-trails`, { params });
  }
}
