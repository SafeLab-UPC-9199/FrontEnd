export interface SignInRequest {
  email: string;
  password: string;
}

export interface SignInResponse {
  id: number;
  /** Backend serializes the account email in `username` (AuthenticatedUserResource). */
  username: string;
  token: string;
  roles: string[];
}

export interface SignUpRequest {
  email: string;
  password: string;
  fullName: string;
  roles: string[];
}
