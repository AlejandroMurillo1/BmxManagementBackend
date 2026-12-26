import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { registerUser } from '../../utils/auth.helper';
import { createTestApp } from '../../utils/create-test-app';
import { cleanDatabase } from '../../utils/db-cleaner';

describe('IAM Organizations, Invitations & Immediate RBAC Revocation (E2E)', () => {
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

  it('[E2E-ORG-01] [E2E-ORG-02] [E2E-ORG-03] [E2E-ORG-04] [E2E-ORG-05] [E2E-ORG-08] [E2E-ORG-09] should execute full Club RBAC flow with invitations and immediate revocation', async () => {
    const president = await registerUser(app, {
      email: 'pres@bmx.co',
      createAthleteProfile: false,
    });
    const coach = await registerUser(app, {
      email: 'coach@bmx.co',
      createAthleteProfile: false,
    });
    const athlete = await registerUser(app, {
      email: 'athlete@bmx.co',
      createAthleteProfile: false,
    });

    // E2E-ORG-01: President creates CLUB
    const createOrgRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${president.accessToken}`)
      .send({ name: 'Club BMX Antioquia', type: 'CLUB', city: 'Medellín' })
      .expect(201);

    const orgId = createOrgRes.body.id as string;

    const mineRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/mine')
      .set('Authorization', `Bearer ${president.accessToken}`)
      .expect(200);

    expect(mineRes.body).toEqual([
      expect.objectContaining({
        roles: ['PRESIDENT'],
      }),
    ]);

    // E2E-ORG-02: President invites Coach -> Coach accepts
    const coachInviteRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/invitations`)
      .set('Authorization', `Bearer ${president.accessToken}`)
      .send({ invitedEmail: 'coach@bmx.co', targetRole: 'COACH' })
      .expect(201);

    const coachToken = coachInviteRes.body.token as string;
    expect(coachToken.length).toBeGreaterThanOrEqual(32);

    const coachMembershipRes = await request(app.getHttpServer())
      .post('/api/v1/invitations/accept')
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({ token: coachToken })
      .expect(200);

    const coachMembershipId = coachMembershipRes.body.id as string;

    // E2E-ORG-04: Coach cannot invite another COACH
    const forbiddenInvite = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/invitations`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({ invitedEmail: 'coach2@bmx.co', targetRole: 'COACH' })
      .expect(403);
    expect(forbiddenInvite.body.code).toBe('INVITATION_ROLE_NOT_ALLOWED');

    // E2E-ORG-03: Coach invites Athlete -> Athlete accepts (auto-creating AthleteProfile D9)
    const athInviteRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/invitations`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .send({ invitedEmail: 'athlete@bmx.co', targetRole: 'ATHLETE' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/invitations/accept')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({ token: athInviteRes.body.token })
      .expect(200);

    // Athlete profile exists automatically (D9)
    await request(app.getHttpServer())
      .get('/api/v1/athlete-profiles/me')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .expect(200);

    // Coach lists members
    const membersRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/members`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .expect(200);
    expect(membersRes.body.total).toBe(3);

    // E2E-ORG-05: Athlete cannot list members
    const athListMembers = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/members`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .expect(403);
    expect(athListMembers.body.code).toBe('INSUFFICIENT_ORG_ROLE');

    // E2E-ORG-08: President revokes Coach -> Coach gets 403 on the VERY NEXT request
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/memberships/${coachMembershipId}/revoke`)
      .set('Authorization', `Bearer ${president.accessToken}`)
      .expect(200);

    const revokedCoachReq = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/members`)
      .set('Authorization', `Bearer ${coach.accessToken}`)
      .expect(403);
    expect(revokedCoachReq.body.code).toBe('INSUFFICIENT_ORG_ROLE');

    // E2E-ORG-09: Sole President cannot leave
    const lastPresLeave = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/leave`)
      .set('Authorization', `Bearer ${president.accessToken}`)
      .expect(409);
    expect(lastPresLeave.body.code).toBe('LAST_PRESIDENT');
  });

  it('[E2E-ORG-06] [E2E-ORG-07] should reject mismatched invitation recipient with 403 and expired invitation with 410 persisting EXPIRED status', async () => {
    const president = await registerUser(app, { email: 'pres@bmx.co' });
    const targetUser = await registerUser(app, { email: 'target@bmx.co' });
    const impostor = await registerUser(app, { email: 'impostor@bmx.co' });

    const orgRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${president.accessToken}`)
      .send({ name: 'Selección Valle', type: 'SELECTION', city: 'Cali' })
      .expect(201);
    const orgId = orgRes.body.id as string;

    const invRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/invitations`)
      .set('Authorization', `Bearer ${president.accessToken}`)
      .send({ invitedEmail: 'target@bmx.co', targetRole: 'ATHLETE' })
      .expect(201);

    const invId = invRes.body.invitation.id as string;
    const token = invRes.body.token as string;

    // E2E-ORG-06: Impostor attempts to accept
    const mismatchRes = await request(app.getHttpServer())
      .post('/api/v1/invitations/accept')
      .set('Authorization', `Bearer ${impostor.accessToken}`)
      .send({ token })
      .expect(403);
    expect(mismatchRes.body.code).toBe('INVITATION_EMAIL_MISMATCH');

    // E2E-ORG-07: Expire invitation in DB keeping expires_at > created_at constraint valid
    await dataSource.query(
      `UPDATE iam.invitations
       SET created_at = now() - interval '10 days',
           expires_at = now() - interval '1 day'
       WHERE id = $1`,
      [invId],
    );

    const expiredRes = await request(app.getHttpServer())
      .post('/api/v1/invitations/accept')
      .set('Authorization', `Bearer ${targetUser.accessToken}`)
      .send({ token })
      .expect(410);
    expect(expiredRes.body.code).toBe('INVITATION_EXPIRED');

    const rows: Array<{ status: string }> = await dataSource.query(
      'SELECT status FROM iam.invitations WHERE id = $1',
      [invId],
    );
    expect(rows[0]?.status).toBe('EXPIRED');
  });

  it('[E2E-ORG-10] [E2E-ORG-11] should reactivate the exact same membership row after leave + re-invite and return 400 INVALID_ORGANIZATION_ID on malformed UUID', async () => {
    const president = await registerUser(app, { email: 'pres@bmx.co' });
    const athlete = await registerUser(app, { email: 'ath@bmx.co' });

    const orgRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${president.accessToken}`)
      .send({ name: 'Club Bogotá', type: 'CLUB', city: 'Bogotá' })
      .expect(201);
    const orgId = orgRes.body.id as string;

    const inv1 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/invitations`)
      .set('Authorization', `Bearer ${president.accessToken}`)
      .send({ invitedEmail: 'ath@bmx.co', targetRole: 'ATHLETE' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/invitations/accept')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({ token: inv1.body.token })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/leave`)
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .expect(204);

    const inv2 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/invitations`)
      .set('Authorization', `Bearer ${president.accessToken}`)
      .send({ invitedEmail: 'ath@bmx.co', targetRole: 'ATHLETE' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/invitations/accept')
      .set('Authorization', `Bearer ${athlete.accessToken}`)
      .send({ token: inv2.body.token })
      .expect(200);

    const countRows: Array<{ count: string }> = await dataSource.query(
      'SELECT COUNT(*)::text AS count FROM iam.organization_memberships WHERE user_id = $1 AND organization_id = $2',
      [athlete.userId, orgId],
    );
    expect(countRows[0]?.count).toBe('1');

    // E2E-ORG-11
    const badIdRes = await request(app.getHttpServer())
      .get('/api/v1/organizations/not-a-uuid')
      .set('Authorization', `Bearer ${president.accessToken}`)
      .expect(400);
    expect(badIdRes.body.code).toBe('INVALID_ORGANIZATION_ID');
  });

  it('[E2E-ORG-12] should support in-app invitations/mine inbox (accept/decline by ID) and enforce max 1 active CLUB for ATHLETE while allowing SELECTION', async () => {
    const presClubA = await registerUser(app, {
      email: 'pres.cluba@bmx.co',
      createAthleteProfile: false,
    });
    const presClubB = await registerUser(app, {
      email: 'pres.clubb@bmx.co',
      createAthleteProfile: false,
    });
    const presSelection = await registerUser(app, {
      email: 'pres.sel@bmx.co',
      createAthleteProfile: false,
    });
    const rider = await registerUser(app, {
      email: 'inbox.rider@bmx.co',
      createAthleteProfile: true,
    });

    const clubA = (
      await request(app.getHttpServer())
        .post('/api/v1/organizations')
        .set('Authorization', `Bearer ${presClubA.accessToken}`)
        .send({ name: 'Club A BMX', type: 'CLUB', city: 'Medellín' })
        .expect(201)
    ).body as { id: string };

    const clubB = (
      await request(app.getHttpServer())
        .post('/api/v1/organizations')
        .set('Authorization', `Bearer ${presClubB.accessToken}`)
        .send({ name: 'Club B BMX', type: 'CLUB', city: 'Bello' })
        .expect(201)
    ).body as { id: string };

    const selection = (
      await request(app.getHttpServer())
        .post('/api/v1/organizations')
        .set('Authorization', `Bearer ${presSelection.accessToken}`)
        .send({ name: 'Preselección Antioquia', type: 'SELECTION', city: 'Medellín' })
        .expect(201)
    ).body as { id: string };

    // Issue 3 invitations to rider: Club A, Club B, and Selection
    const invClubA = (
      await request(app.getHttpServer())
        .post(`/api/v1/organizations/${clubA.id}/invitations`)
        .set('Authorization', `Bearer ${presClubA.accessToken}`)
        .send({ invitedEmail: 'inbox.rider@bmx.co', targetRole: 'ATHLETE' })
        .expect(201)
    ).body.invitation as { id: string };

    const invClubB = (
      await request(app.getHttpServer())
        .post(`/api/v1/organizations/${clubB.id}/invitations`)
        .set('Authorization', `Bearer ${presClubB.accessToken}`)
        .send({ invitedEmail: 'inbox.rider@bmx.co', targetRole: 'ATHLETE' })
        .expect(201)
    ).body.invitation as { id: string };

    const invSel = (
      await request(app.getHttpServer())
        .post(`/api/v1/organizations/${selection.id}/invitations`)
        .set('Authorization', `Bearer ${presSelection.accessToken}`)
        .send({ invitedEmail: 'inbox.rider@bmx.co', targetRole: 'ATHLETE' })
        .expect(201)
    ).body.invitation as { id: string };

    // Rider checks in-app inbox
    const inboxRes = await request(app.getHttpServer())
      .get('/api/v1/invitations/mine?status=PENDING')
      .set('Authorization', `Bearer ${rider.accessToken}`)
      .expect(200);
    expect(inboxRes.body).toHaveLength(3);
    expect(inboxRes.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: invClubA.id,
          organizationName: 'Club A BMX',
          organizationType: 'CLUB',
        }),
        expect.objectContaining({
          id: invSel.id,
          organizationName: 'Preselección Antioquia',
          organizationType: 'SELECTION',
        }),
      ]),
    );

    // Rider accepts Club A directly from inbox by ID
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invClubA.id}/accept`)
      .set('Authorization', `Bearer ${rider.accessToken}`)
      .expect(200);

    // Rider tries to also accept Club B -> 409 ATHLETE_ALREADY_IN_CLUB
    const secondClubRes = await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invClubB.id}/accept`)
      .set('Authorization', `Bearer ${rider.accessToken}`)
      .expect(409);
    expect(secondClubRes.body.code).toBe('ATHLETE_ALREADY_IN_CLUB');

    // Rider declines Club B from inbox
    const declineRes = await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invClubB.id}/decline`)
      .set('Authorization', `Bearer ${rider.accessToken}`)
      .expect(200);
    expect(declineRes.body.status).toBe('DECLINED');

    // Rider CAN accept Preselección/Selección alongside Club A!
    await request(app.getHttpServer())
      .post(`/api/v1/invitations/${invSel.id}/accept`)
      .set('Authorization', `Bearer ${rider.accessToken}`)
      .expect(200);

    // Pending inbox is now empty
    const emptyInboxRes = await request(app.getHttpServer())
      .get('/api/v1/invitations/mine?status=PENDING')
      .set('Authorization', `Bearer ${rider.accessToken}`)
      .expect(200);
    expect(emptyInboxRes.body).toHaveLength(0);
  });
});
