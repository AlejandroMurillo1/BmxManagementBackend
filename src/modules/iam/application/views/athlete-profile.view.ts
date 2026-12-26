import type { Gender } from '../../domain/enums/gender.enum';

export interface AthleteProfileView {
  id: string;
  userId: string;
  birthDate: string | null;
  gender: Gender | null;
  category: string | null;
  createdAt: Date;
  updatedAt: Date;
}
