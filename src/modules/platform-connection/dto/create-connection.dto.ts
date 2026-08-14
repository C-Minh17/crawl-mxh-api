import { IsBoolean, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PlatformType } from '../../../common/enums/platform-type.enum';

export class CreateConnectionDto {
  @ApiProperty({ enum: PlatformType, example: PlatformType.TIKTOK })
  @IsEnum(PlatformType)
  platform: PlatformType;

  @ApiProperty({ example: 'vn_shop_12345' })
  @IsString()
  @IsNotEmpty()
  externalShopId: string;

  @ApiProperty({ example: 'your_access_token_here' })
  @IsString()
  @IsNotEmpty()
  accessToken: string;

  @ApiProperty({ example: 'your_refresh_token_here' })
  @IsString()
  @IsNotEmpty()
  refreshToken: string;

  @ApiProperty({ example: '2026-12-31T23:59:59.000Z' })
  @IsNotEmpty()
  expiresAt: string | Date;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
