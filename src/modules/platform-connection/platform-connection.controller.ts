import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { PlatformConnectionService } from './platform-connection.service';
import { CreateConnectionDto } from './dto/create-connection.dto';

@ApiTags('Platform Connections')
@Controller('platform-connections')
export class PlatformConnectionController {
  constructor(
    private readonly connectionService: PlatformConnectionService,
  ) { }

  @Post()
  @ApiOperation({
    summary: 'Save or update credentials/tokens for TikTok Shop or Shopee',
  })
  @ApiResponse({ status: 201, description: 'Connection saved successfully' })
  async createOrUpdate(@Body() dto: CreateConnectionDto) {
    return this.connectionService.createOrUpdate(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all platform connections' })
  async findAll() {
    return this.connectionService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get details of a platform connection' })
  async findOne(@Param('id') id: string) {
    const conn = await this.connectionService.getConnectionById(id);
    return {
      id: conn.id,
      platform: conn.platform,
      externalShopId: conn.externalShopId,
      expiresAt: conn.expiresAt,
      isActive: conn.isActive,
      createdAt: conn.createdAt,
      updatedAt: conn.updatedAt,
      isExpired: new Date(conn.expiresAt) <= new Date(),
    };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a platform connection' })
  async remove(@Param('id') id: string) {
    return this.connectionService.remove(id);
  }
}
