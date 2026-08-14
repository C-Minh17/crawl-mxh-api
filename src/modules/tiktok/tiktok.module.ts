import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TiktokService } from './tiktok.service';
import { TiktokAuthService } from './tiktok-auth.service';
import { PlatformConnectionModule } from '../platform-connection/platform-connection.module';

@Module({
  imports: [HttpModule, PlatformConnectionModule],
  providers: [TiktokService, TiktokAuthService],
  exports: [TiktokService, TiktokAuthService],
})
export class TiktokModule {}
