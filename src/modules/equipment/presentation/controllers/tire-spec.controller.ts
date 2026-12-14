import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { TireSpecService } from '../../application/services/tire-spec.service';
import { ListTireSpecsQueryDto } from '../dto/list-tire-specs-query.dto';
import { TireSpecResponseDto } from '../dto/tire-spec.response.dto';

@ApiTags('Equipment')
@ApiBearerAuth()
@Controller('equipment/tire-specs')
export class TireSpecController {
  constructor(private readonly tireSpecService: TireSpecService) {}

  @Get()
  @ApiOperation({ summary: 'List BMX tire specifications catalog' })
  @ApiOkResponse({ type: [TireSpecResponseDto] })
  async list(@Query() query: ListTireSpecsQueryDto): Promise<TireSpecResponseDto[]> {
    const filter = query.sizeLabel ? { sizeLabel: query.sizeLabel } : undefined;
    const views = await this.tireSpecService.list(filter);
    return views.map((view) => TireSpecResponseDto.from(view));
  }
}
