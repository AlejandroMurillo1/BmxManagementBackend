import { randomUUID } from 'node:crypto';
import type { DataSource } from 'typeorm';

export async function insertUser(
  ds: DataSource,
  overrides: Partial<{
    id: string;
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
  }> = {},
): Promise<{ id: string; email: string }> {
  const id = overrides.id ?? randomUUID();
  const email = overrides.email ?? `user-${id.slice(0, 8)}@bmx.co`;
  await ds.query(
    `INSERT INTO iam.users (id, email, password_hash, first_name, last_name, is_active)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      id,
      email,
      overrides.passwordHash ?? '$argon2id$v=19$hash',
      overrides.firstName ?? 'Rider',
      overrides.lastName ?? 'Test',
      overrides.isActive ?? true,
    ],
  );
  return { id, email };
}

export async function insertAthleteProfile(
  ds: DataSource,
  overrides: {
    id?: string;
    userId: string;
    birthDate?: string | null;
    gender?: string | null;
    category?: string | null;
  },
): Promise<{ id: string; userId: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO iam.athlete_profiles (id, user_id, birth_date, gender, category)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      id,
      overrides.userId,
      overrides.birthDate ?? null,
      overrides.gender ?? null,
      overrides.category ?? null,
    ],
  );
  return { id, userId: overrides.userId };
}

export async function insertOrganization(
  ds: DataSource,
  overrides: {
    id?: string;
    name?: string;
    type?: 'CLUB' | 'SELECTION';
    city?: string | null;
    isActive?: boolean;
    createdBy: string;
  },
): Promise<{ id: string; type: 'CLUB' | 'SELECTION' }> {
  const id = overrides.id ?? randomUUID();
  const type = overrides.type ?? 'CLUB';
  await ds.query(
    `INSERT INTO iam.organizations (id, name, type, city, is_active, created_by)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      id,
      overrides.name ?? `Org ${id.slice(0, 8)}`,
      type,
      overrides.city ?? 'Medellín',
      overrides.isActive ?? true,
      overrides.createdBy,
    ],
  );
  return { id, type };
}

export async function insertMembership(
  ds: DataSource,
  overrides: {
    id?: string;
    userId: string;
    organizationId: string;
    role: 'ATHLETE' | 'COACH' | 'PRESIDENT';
    status?: 'ACTIVE' | 'REVOKED' | 'LEFT';
    joinedAt?: Date;
    updatedBy?: string | null;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO iam.organization_memberships (id, user_id, organization_id, role, status, joined_at, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      id,
      overrides.userId,
      overrides.organizationId,
      overrides.role,
      overrides.status ?? 'ACTIVE',
      overrides.joinedAt ?? new Date(),
      overrides.updatedBy ?? null,
    ],
  );
  return { id };
}

export async function insertInvitation(
  ds: DataSource,
  overrides: {
    id?: string;
    organizationId: string;
    invitedEmail: string;
    targetRole: 'ATHLETE' | 'COACH' | 'PRESIDENT';
    token?: string;
    status?: 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';
    expiresAt?: Date;
    invitedBy: string;
  },
): Promise<{ id: string; token: string }> {
  const id = overrides.id ?? randomUUID();
  const token = overrides.token ?? id.replace(/-/g, '').repeat(2);
  await ds.query(
    `INSERT INTO iam.invitations (id, organization_id, invited_email, target_role, token, status, expires_at, invited_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      overrides.organizationId,
      overrides.invitedEmail,
      overrides.targetRole,
      token,
      overrides.status ?? 'PENDING',
      overrides.expiresAt ?? new Date(Date.now() + 7 * 86_400_000),
      overrides.invitedBy,
    ],
  );
  return { id, token };
}

export async function insertTireSpec(
  ds: DataSource,
  overrides: Partial<{
    id: string;
    brand: string;
    model: string;
    sizeLabel: string;
    effectiveCircumferenceMm: number;
    effectiveDiameterIn: number;
    isSystemDefault: boolean;
  }> = {},
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO equipment.tire_specs (
       id, brand, model, size_label, effective_circumference_mm, effective_diameter_in, is_system_default
     ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      id,
      overrides.brand ?? `Brand-${id.slice(0, 6)}`,
      overrides.model ?? `Model-${id.slice(0, 6)}`,
      overrides.sizeLabel ?? '20 x 1.75',
      overrides.effectiveCircumferenceMm ?? 1554.77,
      overrides.effectiveDiameterIn ?? 19.48,
      overrides.isSystemDefault ?? false,
    ],
  );
  return { id };
}

export async function insertBikeSetup(
  ds: DataSource,
  overrides: {
    id?: string;
    athleteId: string;
    name?: string;
    wheelClass?: string;
    frame?: string | null;
    frameSize?: string | null;
    handlebar?: string | null;
    handlebarRiseIn?: number | null;
    crankLengthMm?: number;
    chainringTeeth?: number;
    rearCogTeeth?: number;
    rearTireId?: string;
    frontTireId?: string | null;
    defaultPsiFront?: number | null;
    defaultPsiRear?: number | null;
    isPrimary?: boolean;
    isActive?: boolean;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO equipment.bike_setups (
       id, athlete_id, name, wheel_class, frame, frame_size, handlebar, handlebar_rise_in,
       crank_length_mm, chainring_teeth, rear_cog_teeth, rear_tire_id, front_tire_id,
       default_psi_front, default_psi_rear, is_primary, is_active
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)`,
    [
      id,
      overrides.athleteId,
      overrides.name ?? 'Meybo Race Bike',
      overrides.wheelClass ?? 'CLASS_20',
      overrides.frame ?? null,
      overrides.frameSize ?? null,
      overrides.handlebar ?? null,
      overrides.handlebarRiseIn ?? null,
      overrides.crankLengthMm ?? 175,
      overrides.chainringTeeth ?? 44,
      overrides.rearCogTeeth ?? 16,
      overrides.rearTireId ?? '10000000-0000-4000-8000-000000000006',
      overrides.frontTireId ?? null,
      overrides.defaultPsiFront ?? null,
      overrides.defaultPsiRear ?? null,
      overrides.isPrimary ?? false,
      overrides.isActive ?? true,
    ],
  );
  return { id };
}

export async function insertTrainingCycle(
  ds: DataSource,
  overrides: {
    id?: string;
    organizationId?: string | null;
    name?: string;
    startDate?: string;
    endDate?: string;
    notes?: string | null;
    createdBy: string;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO training.training_cycles (
       id, organization_id, name, start_date, end_date, notes, created_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      id,
      overrides.organizationId ?? null,
      overrides.name ?? 'Macrociclo BMX',
      overrides.startDate ?? '2026-03-01',
      overrides.endDate ?? '2026-06-30',
      overrides.notes ?? null,
      overrides.createdBy,
    ],
  );
  return { id };
}

export async function insertTrainingSession(
  ds: DataSource,
  overrides: {
    id?: string;
    organizationId?: string | null;
    cycleId?: string | null;
    trackId?: string | null;
    title?: string;
    sessionType?: string;
    scheduledAt?: Date;
    durationMinutes?: number | null;
    visibility?: string;
    status?: string;
    planNotes?: string | null;
    coachSummary?: string | null;
    createdBy: string;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  const organizationId = overrides.organizationId ?? null;
  const defaultVisibility = organizationId !== null ? 'ORGANIZATION' : 'PRIVATE';
  await ds.query(
    `INSERT INTO training.training_sessions (
       id, organization_id, cycle_id, track_id, title, session_type, scheduled_at,
       duration_minutes, visibility, status, plan_notes, coach_summary, created_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      id,
      organizationId,
      overrides.cycleId ?? null,
      overrides.trackId ?? null,
      overrides.title ?? 'Sesión Partidor',
      overrides.sessionType ?? 'GATE_START',
      overrides.scheduledAt ?? new Date('2026-03-15T15:00:00.000Z'),
      overrides.durationMinutes !== undefined ? overrides.durationMinutes : 60,
      overrides.visibility ?? defaultVisibility,
      overrides.status ?? 'SCHEDULED',
      overrides.planNotes ?? null,
      overrides.coachSummary ?? null,
      overrides.createdBy,
    ],
  );
  return { id };
}

export async function insertSessionAttendance(
  ds: DataSource,
  overrides: {
    id?: string;
    sessionId: string;
    athleteId: string;
    rsvpStatus?: string;
    rsvpAt?: Date | null;
    actualStatus?: string | null;
    rpeFatigue?: number | null;
    athleteNotes?: string | null;
    confirmedBy?: string | null;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO training.session_attendances (
       id, session_id, athlete_id, rsvp_status, rsvp_at, actual_status,
       rpe_fatigue, athlete_notes, confirmed_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      overrides.sessionId,
      overrides.athleteId,
      overrides.rsvpStatus ?? 'PENDING',
      overrides.rsvpAt ?? null,
      overrides.actualStatus ?? null,
      overrides.rpeFatigue ?? null,
      overrides.athleteNotes ?? null,
      overrides.confirmedBy ?? null,
    ],
  );
  return { id };
}

export async function insertTrack(
  ds: DataSource,
  overrides: Partial<{
    id: string;
    name: string;
    city: string;
    lengthMeters: number | null;
    surfaceType: string | null;
    isVerified: boolean;
    createdBy: string | null;
  }> = {},
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO timetrials.tracks (
       id, name, city, length_meters, surface_type, is_verified, created_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      id,
      overrides.name ?? `Pista-${id.slice(0, 6)}`,
      overrides.city ?? 'Medellín',
      overrides.lengthMeters ?? null,
      overrides.surfaceType ?? null,
      overrides.isVerified ?? false,
      overrides.createdBy ?? null,
    ],
  );
  return { id };
}

export async function insertTestType(
  ds: DataSource,
  overrides: Partial<{
    id: string;
    organizationId: string | null;
    name: string;
    category: string;
    distanceMeters: number | null;
    isSystemDefault: boolean;
  }> = {},
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO timetrials.test_types (
       id, organization_id, name, category, distance_meters, is_system_default
     ) VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      id,
      overrides.organizationId ?? null,
      overrides.name ?? `Prueba-${id.slice(0, 6)}`,
      overrides.category ?? 'SPRINT',
      overrides.distanceMeters ?? null,
      overrides.isSystemDefault ?? false,
    ],
  );
  return { id };
}

export async function insertTimeTrialBlock(
  ds: DataSource,
  overrides: {
    id?: string;
    sessionId: string;
    testTypeId?: string;
    trackCondition?: string;
    windCondition?: string | null;
    timingMethod?: string;
    hasRivals?: boolean;
    notes?: string | null;
    createdBy: string;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO timetrials.time_trial_blocks (
       id, session_id, test_type_id, track_condition, wind_condition,
       timing_method, has_rivals, notes, created_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      overrides.sessionId,
      overrides.testTypeId ?? '30000000-0000-4000-8000-000000000002',
      overrides.trackCondition ?? 'DRY',
      overrides.windCondition ?? null,
      overrides.timingMethod ?? 'PHOTOCELL',
      overrides.hasRivals ?? false,
      overrides.notes ?? null,
      overrides.createdBy,
    ],
  );
  return { id };
}

const DEFAULT_SQL_BIKE_SNAPSHOT = {
  schemaVersion: 1,
  bikeSetupId: '550e8400-e29b-41d4-a716-446655440099',
  name: 'Meybo Holeshot Carbon',
  wheelClass: 'CLASS_20',
  frame: null,
  frameSize: null,
  handlebar: null,
  handlebarRiseIn: null,
  crankLengthMm: 175,
  chainringTeeth: 44,
  rearCogTeeth: 16,
  rearTire: {
    id: '10000000-0000-4000-8000-000000000006',
    brand: 'Maxxis',
    model: 'Torch',
    sizeLabel: '20 x 1.75',
    effectiveCircumferenceMm: 1554.77,
    effectiveDiameterIn: 19.48,
  },
  frontTire: null,
  psiFront: 85,
  psiRear: 90,
  computedGearing: { rolloutM: 4.28, gearInches: 53.57, gainRatio: 3.89 },
  capturedAt: '2026-04-02T14:00:00.000Z',
};

export async function insertTimeTrialRound(
  ds: DataSource,
  overrides: {
    id?: string;
    blockId: string;
    athleteId: string;
    roundNumber?: number;
    timeMs?: number;
    reactionTimeMs?: number | null;
    restSeconds?: number | null;
    splits?: unknown | null;
    bikeSetupId?: string | null;
    bikeSnapshot?: unknown;
    isValid?: boolean;
    invalidationReason?: string | null;
    visibility?: string;
    recordedAt?: Date;
    recordedBy: string;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO timetrials.time_trial_rounds (
       id, block_id, athlete_id, round_number, time_ms, reaction_time_ms,
       rest_seconds, splits, bike_setup_id, bike_snapshot, is_valid,
       invalidation_reason, visibility, recorded_at, recorded_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
    [
      id,
      overrides.blockId,
      overrides.athleteId,
      overrides.roundNumber ?? 1,
      overrides.timeMs !== undefined ? overrides.timeMs : 32450,
      overrides.reactionTimeMs !== undefined ? overrides.reactionTimeMs : null,
      overrides.restSeconds !== undefined ? overrides.restSeconds : null,
      overrides.splits !== undefined && overrides.splits !== null
        ? JSON.stringify(overrides.splits)
        : null,
      overrides.bikeSetupId ?? null,
      JSON.stringify(overrides.bikeSnapshot ?? DEFAULT_SQL_BIKE_SNAPSHOT),
      overrides.isValid !== undefined ? overrides.isValid : true,
      overrides.invalidationReason ?? null,
      overrides.visibility ?? 'ORGANIZATION',
      overrides.recordedAt ?? new Date('2026-04-02T14:30:00.000Z'),
      overrides.recordedBy,
    ],
  );
  return { id };
}

export async function insertExercise(
  ds: DataSource,
  overrides: Partial<{
    id: string;
    organizationId: string | null;
    name: string;
    category: string;
    isSystemDefault: boolean;
  }> = {},
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO physical.exercises (
       id, organization_id, name, category, is_system_default
     ) VALUES ($1, $2, $3, $4, $5)`,
    [
      id,
      overrides.organizationId ?? null,
      overrides.name ?? `Ejercicio-${id.slice(0, 6)}`,
      overrides.category ?? 'STRENGTH',
      overrides.isSystemDefault ?? false,
    ],
  );
  return { id };
}

export async function insertOneRmRecord(
  ds: DataSource,
  overrides: {
    id?: string;
    athleteId: string;
    exerciseId?: string;
    weightKg?: number;
    measurementMethod?: string;
    isVerified?: boolean;
    recordedAt?: string;
    recordedBy: string;
    notes?: string | null;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO physical.one_rm_records (
       id, athlete_id, exercise_id, weight_kg, measurement_method,
       is_verified, recorded_at, recorded_by, notes
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      overrides.athleteId,
      overrides.exerciseId ?? '40000000-0000-4000-8000-000000000001',
      overrides.weightKg !== undefined ? overrides.weightKg : 140,
      overrides.measurementMethod ?? 'ENCODER',
      overrides.isVerified ?? false,
      overrides.recordedAt ?? '2026-04-15',
      overrides.recordedBy,
      overrides.notes ?? null,
    ],
  );
  return { id };
}

export async function insertBodyMeasurement(
  ds: DataSource,
  overrides: {
    id?: string;
    athleteId: string;
    weightKg?: number;
    heightCm?: number | null;
    bodyFatPct?: number | null;
    extraMetrics?: unknown | null;
    recordedAt?: string;
    recordedBy: string;
    createdAt?: Date;
  },
): Promise<{ id: string }> {
  const id = overrides.id ?? randomUUID();
  await ds.query(
    `INSERT INTO physical.body_measurements (
       id, athlete_id, weight_kg, height_cm, body_fat_pct,
       extra_metrics, recorded_at, recorded_by, created_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, COALESCE($9, now()))`,
    [
      id,
      overrides.athleteId,
      overrides.weightKg !== undefined ? overrides.weightKg : 70,
      overrides.heightCm !== undefined ? overrides.heightCm : null,
      overrides.bodyFatPct !== undefined ? overrides.bodyFatPct : null,
      overrides.extraMetrics !== undefined && overrides.extraMetrics !== null
        ? JSON.stringify(overrides.extraMetrics)
        : null,
      overrides.recordedAt ?? '2026-04-10',
      overrides.recordedBy,
      overrides.createdAt ?? null,
    ],
  );
  return { id };
}
