export interface TrainingCycleView {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly notes: string | null;
  readonly createdBy: string;
  readonly createdAt: Date;
}
