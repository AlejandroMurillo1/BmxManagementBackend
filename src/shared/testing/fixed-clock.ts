import type { Clock } from '../domain/clock';

export class FixedClock implements Clock {
  private current: Date;

  constructor(isoDate = '2026-01-15T12:00:00.000Z') {
    this.current = new Date(isoDate);
  }

  now(): Date {
    return new Date(this.current.getTime());
  }

  set(isoDate: string): void {
    this.current = new Date(isoDate);
  }

  advanceMs(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
