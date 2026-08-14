import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { PlatformConnectionService } from '../platform-connection/platform-connection.service';
import { PlatformType } from '../../common/enums/platform-type.enum';

@Injectable()
export class TiktokAuthService {
  private readonly logger = new Logger(TiktokAuthService.name);
  private readonly appKey: string;
  private readonly appSecret: string;
  private readonly baseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly connectionService: PlatformConnectionService,
  ) {
    this.appKey = this.configService.get<string>('tiktok.appKey', '');
    this.appSecret = this.configService.get<string>('tiktok.appSecret', '');
    this.baseUrl = this.configService.get<string>(
      'tiktok.apiBaseUrl',
      'https://open-api.tiktokglobalshop.com',
    );
  }

  /**
   * Exchange authorization code for access_token & refresh_token
   */
  async getAccessTokenByAuthCode(
    authCode: string,
    shopId: string,
  ): Promise<{ accessToken: string; refreshToken: string; expiresAt: Date }> {
    if (!this.appKey || !this.appSecret) {
      this.logger.warn(
        'TikTok App Key/Secret not set in env. Using simulated tokens.',
      );
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
      const tokenData = {
        accessToken: `simulated_tt_token_${Date.now()}`,
        refreshToken: `simulated_tt_refresh_${Date.now()}`,
        expiresAt,
      };

      await this.connectionService.createOrUpdate({
        platform: PlatformType.TIKTOK,
        externalShopId: shopId,
        accessToken: tokenData.accessToken,
        refreshToken: tokenData.refreshToken,
        expiresAt: tokenData.expiresAt.toISOString(),
      });

      return tokenData;
    }

    const url = `${this.baseUrl}/api/v2/token/get`;
    const params = {
      app_key: this.appKey,
      app_secret: this.appSecret,
      auth_code: authCode,
      grant_type: 'authorized_code',
    };

    try {
      const response = await firstValueFrom(
        this.httpService.get(url, { params }),
      );
      const data = response.data?.data;

      if (!data?.access_token) {
        throw new Error(
          response.data?.message || 'Failed to exchange TikTok auth code',
        );
      }

      const expiresAt = new Date(Date.now() + (data.expire_in || 86400) * 1000);

      await this.connectionService.createOrUpdate({
        platform: PlatformType.TIKTOK,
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
      this.logger.error(`Error exchanging TikTok auth code: ${err.message}`);
      throw err;
    }
  }

  /**
   * Refresh expired access token using refresh_token
   */
  async refreshAccessToken(
    shopId: string,
    refreshToken: string,
  ): Promise<string> {
    if (!this.appKey || !this.appSecret) {
      const newExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      const newAccessToken = `simulated_refreshed_tt_token_${Date.now()}`;
      await this.connectionService.createOrUpdate({
        platform: PlatformType.TIKTOK,
        externalShopId: shopId,
        accessToken: newAccessToken,
        refreshToken: refreshToken,
        expiresAt: newExpiresAt.toISOString(),
      });
      return newAccessToken;
    }

    const url = `${this.baseUrl}/api/v2/token/refresh`;
    const params = {
      app_key: this.appKey,
      app_secret: this.appSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    };

    try {
      const response = await firstValueFrom(
        this.httpService.get(url, { params }),
      );
      const data = response.data?.data;

      if (!data?.access_token) {
        throw new Error(
          response.data?.message || 'Failed to refresh TikTok access token',
        );
      }

      const expiresAt = new Date(Date.now() + (data.expire_in || 86400) * 1000);

      await this.connectionService.createOrUpdate({
        platform: PlatformType.TIKTOK,
        externalShopId: shopId,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || refreshToken,
        expiresAt: expiresAt.toISOString(),
      });

      return data.access_token;
    } catch (err: any) {
      this.logger.error(`Error refreshing TikTok token: ${err.message}`);
      throw err;
    }
  }

  /**
   * Ensure access token is valid (auto-refresh if within 30 min of expiry)
   */
  async getValidAccessToken(shopId: string): Promise<string> {
    const connections = await this.connectionService.getActiveConnections(
      PlatformType.TIKTOK,
    );
    const conn = connections.find((c) => c.externalShopId === shopId);

    if (!conn) {
      throw new Error(`TikTok connection for shop "${shopId}" not found`);
    }

    const expiresAt = new Date(conn.expiresAt).getTime();
    const thirtyMinutesMs = 30 * 60 * 1000;

    if (Date.now() + thirtyMinutesMs >= expiresAt) {
      this.logger.log(`Refreshing TikTok access token for shop ${shopId}...`);
      return this.refreshAccessToken(shopId, conn.refreshToken);
    }

    return conn.accessToken;
  }
}
