import { Injectable } from '@nestjs/common';
import { TestTypeService } from './services/test-type.service';
import { TrackService } from './services/track.service';
import type { TestTypeSummary, TrackSummary } from './timetrials.facade.types';

@Injectable()
export class TimeTrialsFacade {
  constructor(
    private readonly trackService: TrackService,
    private readonly testTypeService: TestTypeService,
  ) {}

  async getTrack(trackId: string): Promise<TrackSummary | null> {
    return this.trackService.findTrackSummaryById(trackId);
  }

  async trackExists(trackId: string): Promise<boolean> {
    return this.trackService.doesTrackExist(trackId);
  }

  async getTestType(testTypeId: string): Promise<TestTypeSummary | null> {
    return this.testTypeService.findTestTypeSummaryById(testTypeId);
  }
}
