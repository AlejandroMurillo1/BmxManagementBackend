import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { extractCookiePair, registerUser } from '../../utils/auth.helper';
import { createTestApp } from '../../utils/create-test-app';
import { cleanDatabase } from '../../utils/db-cleaner';

describe('IAM Auth & Athlete Profile Lifecycle (E2E)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const ctx = await createTestApp();
    app = ctx.app;
    dataSource = ctx.moduleRef.get(DataSource);
  });

  beforeEach(async () => {
    await cleanDatabase(dataSource);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('[E2E-AUTH-01] should register user with athleteProfile, set HttpOnly SameSite=Strict refresh_token cookie and resolve GET /auth/me', async () => {
    const registered = await registerUser(app, {
      email: 'mariana@bmx.co',
      firstName: 'Mariana',
      lastName: 'Pajon',
      birthDate: '1991-10-10',
      gender: 'FEMALE',
      category: 'Elite Women',
    });

    expect(registered.rawSetCookieHeader).toContain('refresh_token=');
    expect(registered.rawSetCookieHeader).toContain('HttpOnly');
    expect(registered.rawSetCookieHeader).toContain('SameSite=Strict');
    expect(registered.rawSetCookieHeader).toContain('Path=/api/v1/auth');
    expect(registered.athleteProfileId).toEqual(expect.any(String));

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${registered.accessToken}`)
      .expect(200);

    expect(meRes.body.user.email).toBe('mariana@bmx.co');
    expect(meRes.body.athleteProfile.id).toBe(registered.athleteProfileId);
    expect(meRes.body.athleteProfile.category).toBe('Elite Women');

    const patchedProfile = await request(app.getHttpServer())
      .patch('/api/v1/athlete-profiles/me')
      .set('Authorization', `Bearer ${registered.accessToken}`)
      .send({ category: 'Olympic Elite' })
      .expect(200);

    expect(patchedProfile.body.category).toBe('Olympic Elite');
  });

  it('[E2E-AUTH-02] should login and rotate both accessToken and refresh_token cookie on POST /auth/refresh', async () => {
    const registered = await registerUser(app, { email: 'carlos@bmx.co' });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'carlos@bmx.co', password: registered.password })
      .expect(200);

    const loginAccess = loginRes.body.accessToken as string;
    const { cookiePair: loginCookie } = extractCookiePair(loginRes.headers['set-cookie']);

    const refreshRes = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', loginCookie)
      .expect(200);

    const rotatedAccess = refreshRes.body.accessToken as string;
    const { cookiePair: rotatedCookie } = extractCookiePair(
      refreshRes.headers['set-cookie'],
    );

    expect(rotatedAccess).not.toBe(loginAccess);
    expect(rotatedCookie).not.toBe(loginCookie);
  });

  it('[E2E-AUTH-03] should clear refresh_token cookie with Max-Age=0 on POST /auth/logout', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .expect(204);

    const { rawHeader } = extractCookiePair(res.headers['set-cookie']);
    expect(rawHeader).toContain('refresh_token=;');
    expect(rawHeader).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);
  });

  it('[E2E-AUTH-04] should return 409 EMAIL_ALREADY_REGISTERED when registering duplicate email', async () => {
    await registerUser(app, { email: 'dup@bmx.co' });

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'DUP@bmx.co',
        password: 'Secr3tPass123!',
        firstName: 'Dup',
        lastName: 'User',
      })
      .expect(409);

    expect(res.body.code).toBe('EMAIL_ALREADY_REGISTERED');
  });

  it('[E2E-AUTH-05] should return identical 401 INVALID_CREDENTIALS body on wrong password and unknown email', async () => {
    await registerUser(app, { email: 'known@bmx.co' });

    const wrongPwd = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'known@bmx.co', password: 'WrongPassword99!' })
      .expect(401);

    const unknownEmail = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@bmx.co', password: 'WrongPassword99!' })
      .expect(401);

    expect(wrongPwd.body.code).toBe('INVALID_CREDENTIALS');
    expect(unknownEmail.body.code).toBe('INVALID_CREDENTIALS');
    expect(wrongPwd.body.message).toBe(unknownEmail.body.message);
  });

  it('[E2E-AUTH-06] should return 401 on GET /auth/me without token, with tampered token, or with refresh token used as Bearer', async () => {
    const registered = await registerUser(app);
    const refreshJwt = registered.refreshCookie.split('=')[1] ?? '';

    await request(app.getHttpServer()).get('/api/v1/auth/me').expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${registered.accessToken}tampered`)
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${refreshJwt}`)
      .expect(401);
  });

  it('[E2E-AUTH-07] should immediately reject valid access token with 401 after user is deactivated in PostgreSQL', async () => {
    const registered = await registerUser(app);

    await dataSource.query('UPDATE iam.users SET is_active = false WHERE id = $1', [
      registered.userId,
    ]);

    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${registered.accessToken}`)
      .expect(401);
  });

  it('[E2E-AUTH-08] should return 401 REFRESH_TOKEN_MISSING when calling POST /auth/refresh without cookie', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .expect(401);

    expect(res.body.code).toBe('REFRESH_TOKEN_MISSING');
  });

  it('[E2E-AUTH-09] should reject non-whitelisted fields such as isActive:false on register with 400 VALIDATION_FAILED', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'extra@bmx.co',
        password: 'Secr3tPass123!',
        firstName: 'Extra',
        lastName: 'Field',
        isActive: false,
      })
      .expect(400);

    expect(res.body.code).toBe('VALIDATION_FAILED');
  });
});
