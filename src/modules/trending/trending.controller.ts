import { Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { TrendingService } from './trending.service';
import { QueryTrendingDto } from './dto/query-trending.dto';

@ApiTags('Trending')
@Controller('trending')
export class TrendingController {
  constructor(private readonly trendingService: TrendingService) { }

  @Get()
  @ApiOperation({
    summary: 'Get top trending products ranked by trend_score',
  })
  @ApiResponse({
    status: 200,
    description: 'List of top trending products with score and growth rates',
  })
  async getTrending(@Query() query: QueryTrendingDto) {
    return this.trendingService.getTrending(query);
  }

  @Post('recalculate')
  @ApiOperation({
    summary: 'Manually trigger recalculation of trend scores',
  })
  async recalculate() {
    return this.trendingService.recalculateAll(['24h', '7d']);
  }
}
