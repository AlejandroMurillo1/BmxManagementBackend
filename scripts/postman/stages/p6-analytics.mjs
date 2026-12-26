import {
  createFolder,
  createRequest,
  expectErrorEnvelope,
  expectStatusAndCorrelation,
} from '../helpers.mjs';

export function buildStageP6Folder() {
  const athleteAnalyticsSubfolder = createFolder({
    name: '06.1 - Evolution Curves, Personal Records (PRs) & Block Recovery',
    description:
      'Covers `GET /analytics/athletes/{id}/evolution`, `GET /analytics/athletes/{id}/prs`, and `GET /analytics/athletes/{id}/blocks/{blockId}/recovery` across `SELECTION > CLUB > PRIVATE` read scopes.',
    items: [
      createRequest({
        name: 'Get Athlete 1 Evolution Curve as Selección S Coach (SELECTION > CLUB -> 3 Chronological Points)',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/evolution?trackId={{seededTrackCaliId}}&testTypeId={{seededTestTypeHoleshotId}}&timingMethod=PHOTOCELL',
        tokenVar: 'selectionCoachToken',
        description:
          'Returns the chronological evolution of valid `ORGANIZATION` rounds (`3200 -> 3150 -> 3210 ms`), excluding invalidated Round 4 (`2950 ms`) and `PRIVATE` autonomous rounds (`3080 ms`).',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Evolution curve returns [3200, 3150, 3210] excluding invalidated and PRIVATE rounds', function () {",
          '  const points = pm.response.json();',
          "  pm.expect(points).to.be.an('array').with.lengthOf(3);",
          '  const times = points.map((p) => p.timeMs);',
          '  pm.expect(times).to.eql([3200, 3150, 3210]);',
          '});',
        ],
      }),
      createRequest({
        name: 'Get Athlete 1 Evolution Curve Self-View (Includes PRIVATE Round -> 4 Points)',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/evolution?trackId={{seededTrackCaliId}}&testTypeId={{seededTestTypeHoleshotId}}',
        tokenVar: 'athlete1Token',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Athlete self-view includes PRIVATE 3080 ms round in chronological order', function () {",
          '  const points = pm.response.json();',
          "  pm.expect(points).to.be.an('array').with.lengthOf(4);",
          '  const times = points.map((p) => p.timeMs);',
          '  pm.expect(times).to.eql([3200, 3150, 3210, 3080]);',
          '});',
        ],
      }),
      createRequest({
        name: '[Negative] Evolution Curve With Inverted Date Range (from > to) -> 422 INVALID_DATE_RANGE',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/evolution?from=2026-12-31T00:00:00.000Z&to=2026-01-01T00:00:00.000Z',
        tokenVar: 'athlete1Token',
        tests: expectErrorEnvelope(422, 'INVALID_DATE_RANGE'),
      }),
      createRequest({
        name: 'Get Athlete 1 Official PRs as Club A Coach (3150 ms With Frozen 44x16 bikeSnapshot)',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/prs?trackId={{seededTrackCaliId}}&testTypeId={{seededTestTypeHoleshotId}}',
        tokenVar: 'clubCoachToken',
        description:
          'Confirms PR for coaches is `3150 ms` (excluding invalidated `2950 ms` and private `3080 ms`) and retains the immutable `44x16` (`rolloutM = 4.28`) `bikeSnapshot` even after the bike was updated to `46x16`.',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Coach-visible PR is 3150 ms with frozen 44x16 bikeSnapshot', function () {",
          '  const prs = pm.response.json();',
          "  pm.expect(prs).to.be.an('array').with.lengthOf(1);",
          "  pm.expect(prs[0].roundId).to.eql(pm.collectionVariables.get('athlete1Round2PrId'));",
          '  pm.expect(prs[0].timeMs).to.eql(3150);',
          '  pm.expect(prs[0].bikeSnapshot.chainringTeeth).to.eql(44);',
          '  pm.expect(prs[0].bikeSnapshot.computedGearing.rolloutM).to.eql(4.28);',
          '});',
        ],
      }),
      createRequest({
        name: 'Get Athlete 1 Self-View PRs (Includes PRIVATE 3080 ms With 46x16 bikeSnapshot)',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/prs?trackId={{seededTrackCaliId}}&testTypeId={{seededTestTypeHoleshotId}}',
        tokenVar: 'athlete1Token',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Athlete self-view PR is 3080 ms from PRIVATE session with 46x16 bikeSnapshot', function () {",
          '  const prs = pm.response.json();',
          "  pm.expect(prs).to.be.an('array').with.lengthOf(1);",
          "  pm.expect(prs[0].roundId).to.eql(pm.collectionVariables.get('athlete1PrivateRoundId'));",
          '  pm.expect(prs[0].timeMs).to.eql(3080);',
          '  pm.expect(prs[0].bikeSnapshot.chainringTeeth).to.eql(46);',
          '});',
        ],
      }),
      createRequest({
        name: 'Analyze Athlete 1 Block Recovery (2 Consecutive Valid Transitions · bestRestBucket = 120-239s)',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/blocks/{{clubAHoleshotBlockId}}/recovery',
        tokenVar: 'selectionCoachToken',
        description:
          'Evaluates round-to-round recovery on the 3 valid rounds (`3200 -> 3150` after `180s`, `3150 -> 3210` after `60s`), identifying `120-239s` as the optimal physiological rest bucket.',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Computes exact transitions (-50ms/-1.56% at 180s, +60ms/+1.9% at 60s) and bestRestBucket=120-239s', function () {",
          '  const body = pm.response.json();',
          '  pm.expect(body.roundsCount).to.eql(3);',
          "  pm.expect(body.transitions).to.be.an('array').with.lengthOf(2);",
          '  pm.expect(body.transitions[0].deltaMs).to.eql(-50);',
          '  pm.expect(body.transitions[0].deltaPct).to.eql(-1.56);',
          '  pm.expect(body.transitions[0].restSeconds).to.eql(180);',
          '  pm.expect(body.transitions[1].deltaMs).to.eql(60);',
          '  pm.expect(body.transitions[1].deltaPct).to.eql(1.9);',
          '  pm.expect(body.transitions[1].restSeconds).to.eql(60);',
          "  pm.expect(body.bestRestBucket).to.eql('120-239s');",
          '  pm.expect(body.avgDeltaMs).to.eql(5);',
          '});',
        ],
      }),
      createRequest({
        name: '[Negative] Club A Coach Analyzes Athlete 1 PRIVATE Block Recovery -> 404 BLOCK_NOT_FOUND',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/blocks/{{athlete1PrivateBlockId}}/recovery',
        tokenVar: 'clubCoachToken',
        tests: expectErrorEnvelope(404, 'BLOCK_NOT_FOUND'),
      }),
    ],
  });

  const leaderboardsSubfolder = createFolder({
    name: '06.2 - Organization Leaderboards (CLUB vs SELECTION Aggregation)',
    description:
      'Covers `GET /analytics/organizations/{id}/leaderboard` with track, testType, gender, category, and timingMethod filters across `CLUB` and `SELECTION` scopes.',
    items: [
      createRequest({
        name: 'Get Club A Leaderboard (Ranks Athlete 1 #1 at 3150 ms & Athlete 2 #2 at 3230 ms)',
        method: 'GET',
        path: '/api/v1/analytics/organizations/{{clubAId}}/leaderboard?trackId={{seededTrackCaliId}}&testTypeId={{seededTestTypeHoleshotId}}&gender=FEMALE&category=Elite%20Women&timingMethod=PHOTOCELL',
        tokenVar: 'athlete1Token',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Club A leaderboard ranks Athlete 1 (#1, 3150 ms) ahead of Athlete 2 (#2, 3230 ms)', function () {",
          '  const body = pm.response.json();',
          '  pm.expect(body.total).to.eql(2);',
          "  pm.expect(body.items).to.be.an('array').with.lengthOf(2);",
          '  pm.expect(body.items[0].rank).to.eql(1);',
          "  pm.expect(body.items[0].athleteId).to.eql(pm.collectionVariables.get('athlete1ProfileId'));",
          '  pm.expect(body.items[0].bestTimeMs).to.eql(3150);',
          '  pm.expect(body.items[0].bikeSnapshot.chainringTeeth).to.eql(44);',
          '  pm.expect(body.items[1].rank).to.eql(2);',
          "  pm.expect(body.items[1].athleteId).to.eql(pm.collectionVariables.get('athlete2ProfileId'));",
          '  pm.expect(body.items[1].bestTimeMs).to.eql(3230);',
          '});',
        ],
      }),
      createRequest({
        name: 'Get Selección S National Leaderboard (SELECTION > CLUB Aggregates Athlete 1 Club A Record)',
        method: 'GET',
        path: '/api/v1/analytics/organizations/{{selectionId}}/leaderboard?trackId={{seededTrackCaliId}}&testTypeId={{seededTestTypeHoleshotId}}',
        tokenVar: 'selectionCoachToken',
        description:
          'Selección S automatically aggregates Athlete 1’s `3150 ms` `ORGANIZATION` round recorded inside Club A (`SELECTION > CLUB`), while excluding `PRIVATE` (`3080 ms`) and non-member Athlete 2.',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Selección S leaderboard includes Athlete 1 at 3150 ms and excludes non-member Athlete 2', function () {",
          '  const body = pm.response.json();',
          '  pm.expect(body.total).to.eql(1);',
          '  pm.expect(body.items[0].rank).to.eql(1);',
          "  pm.expect(body.items[0].athleteId).to.eql(pm.collectionVariables.get('athlete1ProfileId'));",
          '  pm.expect(body.items[0].bestTimeMs).to.eql(3150);',
          '});',
        ],
      }),
      createRequest({
        name: '[Negative] Rival Club B Coach Queries Club A Leaderboard -> 403 INSUFFICIENT_ORG_ROLE',
        method: 'GET',
        path: '/api/v1/analytics/organizations/{{clubAId}}/leaderboard?trackId={{seededTrackCaliId}}&testTypeId={{seededTestTypeHoleshotId}}',
        tokenVar: 'rivalCoachToken',
        tests: expectErrorEnvelope(403, 'INSUFFICIENT_ORG_ROLE'),
      }),
    ],
  });

  const dashboardsAndRevocationSubfolder = createFolder({
    name: '06.3 - Consolidated Dashboards & Live Staff Membership Revocation',
    description:
      'Covers `GET /analytics/athletes/{id}/dashboard`, `GET /analytics/organizations/{id}/coach-dashboard`, rule `D14` attendance rate, 7-day high-fatigue alerts (`rpeFatigue >= 8`), and immediate `403` access cut upon revoking Auxiliary Coach membership while preserving historical data.',
    items: [
      createRequest({
        name: 'Get Athlete 1 Self-Dashboard (D14 Attendance 100% · Total sRPE 900 · Weight 70 kg · 3 Latest 1RMs)',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/dashboard?days=30',
        tokenVar: 'athlete1Token',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Self-dashboard aggregates Club A + PRIVATE load (900 sRPE), 100% attendance (D14), 70 kg weight, and 3 latest 1RMs', function () {",
          '  const body = pm.response.json();',
          '  pm.expect(body.attendanceRatePct).to.eql(100);',
          '  pm.expect(body.trainingLoad.totalSrpeLoad).to.eql(900);',
          '  pm.expect(body.validRoundsInWindowCount).to.eql(4);',
          '  pm.expect(body.latestBodyWeight.weightKg).to.eql(70);',
          "  pm.expect(body.latestOneRms).to.be.an('array').with.lengthOf(3);",
          '});',
        ],
      }),
      createRequest({
        name: 'Get Athlete 1 Dashboard as Selección S Coach (Excludes PRIVATE Load -> Total sRPE 540)',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/dashboard?days=30',
        tokenVar: 'selectionCoachToken',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Coach dashboard view of Athlete 1 sees only ORGANIZATION load (540 sRPE) and 3 valid rounds', function () {",
          '  const body = pm.response.json();',
          '  pm.expect(body.attendanceRatePct).to.eql(100);',
          '  pm.expect(body.trainingLoad.totalSrpeLoad).to.eql(540);',
          '  pm.expect(body.validRoundsInWindowCount).to.eql(3);',
          '  pm.expect(body.latestBodyWeight.weightKg).to.eql(70);',
          '});',
        ],
      }),
      createRequest({
        name: '[Negative] Athlete Attempts to Access Club A Coach Dashboard -> 403 INSUFFICIENT_ORG_ROLE',
        method: 'GET',
        path: '/api/v1/analytics/organizations/{{clubAId}}/coach-dashboard',
        tokenVar: 'athlete1Token',
        tests: expectErrorEnvelope(403, 'INSUFFICIENT_ORG_ROLE'),
      }),
      createRequest({
        name: 'Auxiliary Coach Reads Club A Coach Dashboard Before Revocation (200 · Fatigue Alert RPE 9 >= 8)',
        method: 'GET',
        path: '/api/v1/analytics/organizations/{{clubAId}}/coach-dashboard?days=30',
        tokenVar: 'auxCoachToken',
        description:
          'Confirms Auxiliary Coach has active staff access before revocation and verifies the 7-day high-fatigue alert (`rpeFatigue = 9 >= 8`) for Athlete 1.',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Club A Coach Dashboard reports 2 active athletes, 100% group attendance, 4 valid rounds, and Athlete 1 fatigue alert (RPE 9)', function () {",
          '  const body = pm.response.json();',
          "  pm.expect(body.organizationType).to.eql('CLUB');",
          '  pm.expect(body.activeAthletesCount).to.eql(2);',
          '  pm.expect(body.sessionsInWindowCount).to.eql(1);',
          '  pm.expect(body.groupAttendanceRatePct).to.eql(100);',
          '  pm.expect(body.validRoundsInWindowCount).to.eql(4);',
          "  pm.expect(body.fatigueAlerts).to.be.an('array').with.lengthOf(1);",
          "  pm.expect(body.fatigueAlerts[0].athleteId).to.eql(pm.collectionVariables.get('athlete1ProfileId'));",
          '  pm.expect(body.fatigueAlerts[0].rpeFatigue).to.eql(9);',
          '});',
        ],
      }),
      createRequest({
        name: 'Club A President Revokes Auxiliary Coach Membership in Live Session',
        method: 'POST',
        path: '/api/v1/organizations/{{clubAId}}/memberships/{{auxCoachMembershipId}}/revoke',
        tokenVar: 'clubPresidentToken',
        description:
          'Revokes Auxiliary Coach’s membership in Club A to prove immediate `403` enforcement on existing valid JWTs without deleting historical data.',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Auxiliary Coach membership status transitions to REVOKED', function () {",
          "  pm.expect(pm.response.json().status).to.eql('REVOKED');",
          '});',
        ],
      }),
      createRequest({
        name: '[Negative] Revoked Auxiliary Coach Immediately Blocked From Club A Coach Dashboard -> 403 INSUFFICIENT_ORG_ROLE',
        method: 'GET',
        path: '/api/v1/analytics/organizations/{{clubAId}}/coach-dashboard',
        tokenVar: 'auxCoachToken',
        tests: expectErrorEnvelope(403, 'INSUFFICIENT_ORG_ROLE'),
      }),
      createRequest({
        name: '[Negative] Revoked Auxiliary Coach Immediately Blocked From Athlete 1 Dashboard -> 403 ATHLETE_ACCESS_DENIED',
        method: 'GET',
        path: '/api/v1/analytics/athletes/{{athlete1ProfileId}}/dashboard',
        tokenVar: 'auxCoachToken',
        tests: expectErrorEnvelope(403, 'ATHLETE_ACCESS_DENIED'),
      }),
      createRequest({
        name: 'Selección S Coach Dashboard Confirms Historical Records Remain Intact Post-Revocation',
        method: 'GET',
        path: '/api/v1/analytics/organizations/{{selectionId}}/coach-dashboard?days=30',
        tokenVar: 'selectionCoachToken',
        tests: [
          ...expectStatusAndCorrelation(200),
          "pm.test('Selección S Coach Dashboard aggregates Athlete 1 historical rounds and fatigue alert intact', function () {",
          '  const body = pm.response.json();',
          "  pm.expect(body.organizationType).to.eql('SELECTION');",
          '  pm.expect(body.activeAthletesCount).to.eql(1);',
          '  pm.expect(body.validRoundsInWindowCount).to.eql(3);',
          "  pm.expect(body.fatigueAlerts).to.be.an('array').with.lengthOf(1);",
          '  pm.expect(body.fatigueAlerts[0].rpeFatigue).to.eql(9);',
          '});',
        ],
      }),
    ],
  });

  return createFolder({
    name: '06 - Analytics & Dashboards',
    description:
      'Validates cross-schema read-only analytics: evolution curves, PRs with frozen `bike_snapshot`, physiological rest-bucket recovery analysis, `CLUB` and `SELECTION` leaderboards, consolidated athlete & coach dashboards (`D14` attendance rate + 7-day `rpe >= 8` alerts), and live staff membership revocation.',
    items: [
      athleteAnalyticsSubfolder,
      leaderboardsSubfolder,
      dashboardsAndRevocationSubfolder,
    ],
  });
}
