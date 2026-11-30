import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthenticatedUser } from '../domain/model/authenticated-user.entity';
import { AuthenticationPort } from '../domain/ports/authentication.port';
import { SignInRequest, SignInResponse, SignUpRequest, SignUpResponse } from './authentication.dto';

@Injectable({
  providedIn: 'root'
})
export class AuthenticationApiService implements AuthenticationPort {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.platformProviderApiBaseUrl;
  private readonly authPath = environment.platformProviderAuthenticationEndpointPath || '/api/v1/authentication';

  signIn(
    email: string,
    password: string,
    totpCode?: string,
    backupCode?: string
  ): Observable<AuthenticatedUser> {
    const body: SignInRequest = {
      email,
      password,
      ...(totpCode ? { totpCode } : {}),
      ...(backupCode ? { backupCode } : {})
    };
    return this.http.post<SignInResponse>(`${this.baseUrl}${this.authPath}/sign-in`, body).pipe(
      map(response => new AuthenticatedUser(
        response.id,
        response.username,
        response.username,
        response.token ?? '',
        response.roles ?? [],
        response.workspaceId,
        Boolean(response.atRisk),
        Boolean(response.passwordExpired),
        response.securityStatus ?? 'OK',
        Boolean(response.twoFactorRequired)
      ))
    );
  }

  updatePassword(currentPassword: string, newPassword: string): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}${this.authPath}/password`, { currentPassword, newPassword });
  }

  signUp(email: string, password: string, fullName: string): Observable<SignUpResponse> {
    const body: SignUpRequest = { email, password, fullName, roles: [] };
    return this.http.post<SignUpResponse>(`${this.baseUrl}${this.authPath}/sign-up`, body);
  }

  confirmAccount(email: string, code: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}${this.authPath}/confirm-account`, { email, code });
  }

  resendCode(email: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}${this.authPath}/resend-code`, { email });
  }

  cleanTestUsers(): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}${this.authPath}/clean-test-users`);
  }
}
