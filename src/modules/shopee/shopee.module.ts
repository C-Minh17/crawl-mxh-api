import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ShopeeService } from './shopee.service';
import { ShopeeAuthService } from './shopee-auth.service';
import { PlatformConnectionModule } from '../platform-connection/platform-connection.module';

@Module({
  imports: [HttpModule, PlatformConnectionModule],
  providers: [ShopeeService, ShopeeAuthService],
  exports: [ShopeeService, ShopeeAuthService],
})
export class ShopeeModule {}
