import { SurfaceType } from '../domain/enums/surface-type.enum';
import { TestTypeCategory } from '../domain/enums/test-type-category.enum';
import type { TestTypeService } from './services/test-type.service';
import type { TrackService } from './services/track.service';
import { TimeTrialsFacade } from './timetrials.facade';

describe('TimeTrialsFacade', () => {
  function setup() {
    const trackService: jest.Mocked<
      Pick<TrackService, 'findTrackSummaryById' | 'doesTrackExist'>
    > = {
      findTrackSummaryById: jest.fn(),
      doesTrackExist: jest.fn(),
    };
    const testTypeService: jest.Mocked<
      Pick<TestTypeService, 'findTestTypeSummaryById'>
    > = {
      findTestTypeSummaryById: jest.fn(),
    };

    const facade = new TimeTrialsFacade(
      trackService as unknown as TrackService,
      testTypeService as unknown as TestTypeService,
    );
    return { facade, trackService, testTypeService };
  }

  it('should delegate getTrack, trackExists and getTestType strictly to TrackService and TestTypeService (ARCH-09)', async () => {
    const { facade, trackService, testTypeService } = setup();

    const trackSummary = {
      id: '20000000-0000-4000-8000-000000000001',
      name: 'Pista Challenger Cali',
      city: 'Cali',
      lengthMeters: 385,
      surfaceType: SurfaceType.SOILTAC,
      isVerified: true,
    };
    trackService.findTrackSummaryById.mockResolvedValueOnce(trackSummary);
    trackService.findTrackSummaryById.mockResolvedValueOnce(null);
    trackService.doesTrackExist.mockResolvedValueOnce(true);
    trackService.doesTrackExist.mockResolvedValueOnce(false);

    expect(await facade.getTrack(trackSummary.id)).toEqual(trackSummary);
    expect(await facade.getTrack('missing')).toBeNull();
    expect(await facade.trackExists(trackSummary.id)).toBe(true);
    expect(await facade.trackExists('missing')).toBe(false);

    const testTypeSummary = {
      id: '30000000-0000-4000-8000-000000000002',
      organizationId: null,
      name: 'Holeshot',
      category: TestTypeCategory.HOLESHOT,
      distanceMeters: null,
      isSystemDefault: true,
    };
    testTypeService.findTestTypeSummaryById.mockResolvedValueOnce(testTypeSummary);
    testTypeService.findTestTypeSummaryById.mockResolvedValueOnce(null);

    expect(await facade.getTestType(testTypeSummary.id)).toEqual(testTypeSummary);
    expect(await facade.getTestType('missing')).toBeNull();
  });
});
