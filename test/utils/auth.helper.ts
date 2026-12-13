import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

export interface RegisteredTestUser {
  accessToken: string;
  refreshCookie: string;
  rawSetCookieHeader: string;
  userId: string;
  email: string;
  athleteProfileId: string | null;
  password: string;
}

export function extractCookiePair(setCookieHeader: string | string[] | undefined): {
  cookiePair: string;
  rawHeader: string;
} {
  const list = Array.isArray(setCookieHeader)
    ? setCookieHeader
    : setCookieHeader
      ? [setCookieHeader]
      : [];
  const rawHeader = list.find((entry) => entry.startsWith('refresh_token=')) ?? '';
  const cookiePair = rawHeader.split(';')[0] ?? '';
  return { cookiePair, rawHeader };
}

export async function registerUser(
  app: INestApplication,
  overrides: Partial<{
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    createAthleteProfile: boolean;
    birthDate: string;
    gender: 'MALE' | 'FEMALE' | 'OTHER';
    category: string;
  }> = {},
): Promise<RegisteredTestUser> {
  const uniqueSuffix = randomUUID().slice(0, 8);
  const email = (overrides.email ?? `rider-${uniqueSuffix}@bmx.co`).toLowerCase();
  const password = overrides.password ?? 'Secr3tPass123!';

  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .send({
      email,
      password,
      firstName: overrides.firstName ?? 'Rider',
      lastName: overrides.lastName ?? 'Test',
      createAthleteProfile: overrides.createAthleteProfile ?? true,
      ...(overrides.birthDate ? { birthDate: overrides.birthDate } : {}),
      ...(overrides.gender ? { gender: overrides.gender } : {}),
      ...(overrides.category ? { category: overrides.category } : {}),
    })
    .expect(201);

  const { cookiePair, rawHeader } = extractCookiePair(res.headers['set-cookie']);

  return {
    accessToken: res.body.accessToken as string,
    refreshCookie: cookiePair,
    rawSetCookieHeader: rawHeader,
    userId: res.body.user.id as string,
    email: res.body.user.email as string,
    athleteProfileId: (res.body.athleteProfileId as string | null) ?? null,
    password,
  };
}
