import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PlatformType } from '../../../common/enums/platform-type.enum';

export class QueryTrendingDto {
  @ApiPropertyOptional({ enum: PlatformType })
  @IsOptional()
  @IsEnum(PlatformType)
  platform?: PlatformType;

  @ApiPropertyOptional({ example: 'Thời trang' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ example: '24h', default: '24h' })
  @IsOptional()
  @IsString()
  period?: string = '24h';

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;

  @ApiPropertyOptional({ example: 10, description: 'Minimum sales threshold' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minSales?: number = 0;
}
