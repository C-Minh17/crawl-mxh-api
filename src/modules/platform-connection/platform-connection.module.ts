import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlatformConnection } from './entities/platform-connection.entity';
import { PlatformConnectionService } from './platform-connection.service';
import { PlatformConnectionController } from './platform-connection.controller';

@Module({
  imports: [TypeOrmModule.forFeature([PlatformConnection])],
  controllers: [PlatformConnectionController],
  providers: [PlatformConnectionService],
  exports: [PlatformConnectionService],
})
export class PlatformConnectionModule {}
