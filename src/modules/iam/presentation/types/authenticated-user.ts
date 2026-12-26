import 'express';
import type {
  AthleteReadScope,
  OrganizationAccess,
} from '../../application/iam.facade.types';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  athleteProfileId: string | null;
}

export interface AthleteAccessContextValue {
  athleteProfileId: string;
  scope: AthleteReadScope;
}

declare global {
  namespace Express {
    interface User extends AuthenticatedUser {}

    interface Request {
      user?: AuthenticatedUser;
      orgAccess?: OrganizationAccess;
      athleteAccess?: AthleteAccessContextValue;
    }
  }
}
