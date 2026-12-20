import type { Clock } from '../../../../shared/domain/clock';
import { PhysicalErrors } from '../errors/physical.errors';

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const MIN_ALLOWED_DATE = '2000-01-01';

export function validateRecordedCalendarDate(rawDate: string, clock: Clock): string {
  const trimmed = rawDate.trim();
  const match = ISO_DATE_REGEX.exec(trimmed);
  if (!match) {
    throw PhysicalErrors.invalidRecordedDate();
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsedUtc = new Date(Date.UTC(year, month - 1, day));

  if (
    parsedUtc.getUTCFullYear() !== year ||
    parsedUtc.getUTCMonth() !== month - 1 ||
    parsedUtc.getUTCDate() !== day
  ) {
    throw PhysicalErrors.invalidRecordedDate();
  }

  const todayIso = clock.now().toISOString().slice(0, 10);
  if (trimmed < MIN_ALLOWED_DATE || trimmed > todayIso) {
    throw PhysicalErrors.invalidRecordedDate();
  }

  return trimmed;
}
