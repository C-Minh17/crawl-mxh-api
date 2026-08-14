import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { PlatformConnectionService } from '../platform-connection/platform-connection.service';
import { PlatformType } from '../../common/enums/platform-type.enum';
import { HmacSignUtil } from '../../common/utils/hmac-sign.util';

@Injectable()
export class ShopeeAuthService {
  private readonly logger = new Logger(ShopeeAuthService.name);
  private readonly partnerId: string;
  private readonly partnerKey: string;
  private readonly baseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly connectionService: PlatformConnectionService,
  ) {
    this.partnerId = this.configService.get<string>('shopee.partnerId', '');
    this.partnerKey = this.configService.get<string>('shopee.partnerKey', '');
    this.baseUrl = this.configService.get<string>(
      'shopee.apiBaseUrl',
      'https://partner.shopeemobile.com',
    );
  }

  /**
   * Exchange authorization code for Shopee access token & refresh token
   */
  async getAccessTokenByAuthCode(
    code: string,
    shopId: string,
  ): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
    if (!this.partnerId || !this.partnerKey) {
      this.logger.warn(
        'Shopee Partner credentials not set in env. Using simulated tokens.',
      );
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const tokenData = {
        accessToken: `simulated_shopee_token_${Date.now()}`,
        refreshToken: `simulated_shopee_refresh_${Date.now()}`,
        expiresAt,
      };

      await this.connectionService.createOrUpdate({
        platform: PlatformType.SHOPEE,
        externalShopId: shopId,
        accessToken: tokenData.accessToken,
        refreshToken: tokenData.refreshToken,
        expiresAt: tokenData.expiresAt.toISOString(),
      });

      return tokenData;
    }

    const path = '/api/v2/auth/token/get';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = HmacSignUtil.generateShopeeSignature(
      this.partnerKey,
      this.partnerId,
      path,
      timestamp,
    );

    const url = `${this.baseUrl}${path}`;
    const params = {
      partner_id: parseInt(this.partnerId, 10),
      timestamp,
      sign,
    };
    const body = {
      code,
      shop_id: parseInt(shopId, 10),
      partner_id: parseInt(this.partnerId, 10),
    };

    try {
      const response = await firstValueFrom(
        this.httpService.post(url, body, { params }),
      );
      const data = response.data;

      if (!data?.access_token) {
        throw new Error(data?.message || 'Failed to exchange Shopee auth code');
      }

      const expiresAt = new Date(Date.now() + (data.expire_in || 14400) * 1000);

      await this.connectionService.createOrUpdate({
        platform: PlatformType.SHOPEE,
        externalShopId: shopId,
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: expiresAt.toISOString(),
      });

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt,
      };
    } catch (err: any) {
      this.logger.error(`Error exchanging Shopee auth code: ${err.message}`);
      throw err;
    }
  }

  /**
   * Refresh Shopee token
   */
  async refreshAccessToken(
    shopId: string,
    refreshToken: string,
  ): Promise<string> {
    if (!this.partnerId || !this.partnerKey) {
      const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const newAccessToken = `simulated_refreshed_shopee_token_${Date.now()}`;
      await this.connectionService.createOrUpdate({
        platform: PlatformType.SHOPEE,
        externalShopId: shopId,
        accessToken: newAccessToken,
        refreshToken: refreshToken,
        expiresAt: newExpiresAt.toISOString(),
      });
      return newAccessToken;
    }

    const path = '/api/v2/auth/access_token/get';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = HmacSignUtil.generateShopeeSignature(
      this.partnerKey,
      this.partnerId,
      path,
      timestamp,
    );

    const url = `${this.baseUrl}${path}`;
    const params = {
      partner_id: parseInt(this.partnerId, 10),
      timestamp,
      sign,
    };
    const body = {
      refresh_token: refreshToken,
      shop_id: parseInt(shopId, 10),
      partner_id: parseInt(this.partnerId, 10),
    };

    try {
      const response = await firstValueFrom(
        this.httpService.post(url, body, { params }),
      );
      const data = response.data;

      if (!data?.access_token) {
        throw new Error(data?.message || 'Failed to refresh Shopee access token');
      }

      const expiresAt = new Date(Date.now() + (data.expire_in || 14400) * 1000);

      await this.connectionService.createOrUpdate({
        platform: PlatformType.SHOPEE,
        externalShopId: shopId,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || refreshToken,
        expiresAt: expiresAt.toISOString(),
      });

      return data.access_token;
    } catch (err: any) {
      this.logger.error(`Error refreshing Shopee token: ${err.message}`);
      throw err;
    }
  }

  /**
   * Get valid Shopee access token
   */
  async getValidAccessToken(shopId: string): Promise<string> {
    const connections = await this.connectionService.getActiveConnections(
      PlatformType.SHOPEE,
    );
    const conn = connections.find((c) => c.externalShopId === shopId);

    if (!conn) {
      throw new Error(`Shopee connection for shop "${shopId}" not found`);
    }

    const expiresAt = new Date(conn.expiresAt).getTime();
    const thirtyMinutesMs = 30 * 60 * 1000;

    if (Date.now() + thirtyMinutesMs >= expiresAt) {
      this.logger.log(`Refreshing Shopee access token for shop ${shopId}...`);
      return this.refreshAccessToken(shopId, conn.refreshToken);
    }

    return conn.accessToken;
  }
}
