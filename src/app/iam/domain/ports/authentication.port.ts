import { Observable } from 'rxjs';
import { SignUpResponse } from '../../infrastructure/authentication.dto';
import { AuthenticatedUser } from '../model/authenticated-user.entity';

export abstract class AuthenticationPort {
  abstract signIn(
    email: string,
    password: string,
    totpCode?: string,
    backupCode?: string
  ): Observable<AuthenticatedUser>;
  abstract updatePassword(currentPassword: string, newPassword: string): Observable<void>;
  abstract signUp(email: string, password: string, fullName: string): Observable<SignUpResponse>;
  abstract confirmAccount(email: string, code: string): Observable<void>;
  abstract resendCode(email: string): Observable<void>;
  abstract cleanTestUsers(): Observable<void>;
}
