import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { PlatformConnection } from './entities/platform-connection.entity';
import { CreateConnectionDto } from './dto/create-connection.dto';
import { UpdateConnectionDto } from './dto/update-connection.dto';
import { EncryptionUtil } from '../../common/utils/encryption.util';
import { RedisService } from '../../common/redis/redis.service';
import { PlatformType } from '../../common/enums/platform-type.enum';

@Injectable()
export class PlatformConnectionService {
  private readonly logger = new Logger(PlatformConnectionService.name);
  private readonly encryptionKey: string;

  constructor(
    @InjectRepository(PlatformConnection)
    private readonly connectionRepo: Repository<PlatformConnection>,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {
    this.encryptionKey = this.configService.get<string>(
      'security.encryptionKey',
      'default_secret_key_32_bytes_len!',
    );
  }

  private getCacheKey(platform: string, shopId: string): string {
    return `token:${platform}:${shopId}`;
  }

  async createOrUpdate(dto: CreateConnectionDto): Promise<PlatformConnection> {
    const encryptedAccessToken = EncryptionUtil.encrypt(
      dto.accessToken,
      this.encryptionKey,
    );
    const encryptedRefreshToken = EncryptionUtil.encrypt(
      dto.refreshToken,
      this.encryptionKey,
    );

    let connection = await this.connectionRepo.findOne({
      where: {
        platform: dto.platform,
        externalShopId: dto.externalShopId,
      },
    });

    const expiresAt = new Date(dto.expiresAt);

    if (connection) {
      connection.accessToken = encryptedAccessToken;
      connection.refreshToken = encryptedRefreshToken;
      connection.expiresAt = expiresAt;
      if (dto.isActive !== undefined) connection.isActive = dto.isActive;
    } else {
      connection = this.connectionRepo.create({
        platform: dto.platform,
        externalShopId: dto.externalShopId,
        accessToken: encryptedAccessToken,
        refreshToken: encryptedRefreshToken,
        expiresAt,
        isActive: dto.isActive ?? true,
      });
    }

    const saved = await this.connectionRepo.save(connection);

    // Cache decrypted token in Redis with TTL based on expiration
    const ttlSeconds = Math.max(
      10,
      Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    );
    await this.redisService.set(
      this.getCacheKey(dto.platform, dto.externalShopId),
      dto.accessToken,
      ttlSeconds,
    );

    this.logger.log(
      `Saved platform connection: ${dto.platform} / ${dto.externalShopId}`,
    );

    return saved;
  }

  async getActiveConnections(platform?: PlatformType): Promise<PlatformConnection[]> {
    const where: any = { isActive: true };
    if (platform) {
      where.platform = platform;
    }
    const connections = await this.connectionRepo.find({ where });
    return connections.map((conn) => this.decryptConnectionTokens(conn));
  }

  async getConnectionById(id: string): Promise<PlatformConnection> {
    const connection = await this.connectionRepo.findOne({ where: { id } });
    if (!connection) {
      throw new NotFoundException(`Platform connection with ID "${id}" not found`);
    }
    return this.decryptConnectionTokens(connection);
  }

  async getAccessToken(platform: PlatformType, externalShopId: string): Promise<string> {
    const cacheKey = this.getCacheKey(platform, externalShopId);
    const cachedToken = await this.redisService.get(cacheKey);
    if (cachedToken) {
      return cachedToken;
    }

    const connection = await this.connectionRepo.findOne({
      where: { platform, externalShopId, isActive: true },
    });

    if (!connection) {
      throw new NotFoundException(
        `Active connection for platform ${platform} (${externalShopId}) not found`,
      );
    }

    const decrypted = EncryptionUtil.decrypt(
      connection.accessToken,
      this.encryptionKey,
    );

    const ttlSeconds = Math.max(
      10,
      Math.floor((connection.expiresAt.getTime() - Date.now()) / 1000),
    );
    if (ttlSeconds > 0) {
      await this.redisService.set(cacheKey, decrypted, ttlSeconds);
    }

    return decrypted;
  }

  async updateTokens(
    id: string,
    accessToken: string,
    refreshToken: string,
    expiresAt: Date,
  ): Promise<void> {
    const connection = await this.connectionRepo.findOne({ where: { id } });
    if (!connection) {
      throw new NotFoundException(`Connection ${id} not found`);
    }

    connection.accessToken = EncryptionUtil.encrypt(
      accessToken,
      this.encryptionKey,
    );
    connection.refreshToken = EncryptionUtil.encrypt(
      refreshToken,
      this.encryptionKey,
    );
    connection.expiresAt = expiresAt;

    await this.connectionRepo.save(connection);

    const ttlSeconds = Math.max(
      10,
      Math.floor((expiresAt.getTime() - Date.now()) / 1000),
    );
    await this.redisService.set(
      this.getCacheKey(connection.platform, connection.externalShopId),
      accessToken,
      ttlSeconds,
    );
  }

  async findAll(): Promise<any[]> {
    const connections = await this.connectionRepo.find({
      order: { createdAt: 'DESC' },
    });

    return connections.map((conn) => ({
      id: conn.id,
      platform: conn.platform,
      externalShopId: conn.externalShopId,
      expiresAt: conn.expiresAt,
      isActive: conn.isActive,
      createdAt: conn.createdAt,
      updatedAt: conn.updatedAt,
      isExpired: new Date(conn.expiresAt) <= new Date(),
    }));
  }

  async remove(id: string): Promise<{ message: string }> {
    const connection = await this.connectionRepo.findOne({ where: { id } });
    if (!connection) {
      throw new NotFoundException(`Connection ${id} not found`);
    }
    await this.redisService.del(
      this.getCacheKey(connection.platform, connection.externalShopId),
    );
    await this.connectionRepo.remove(connection);
    return { message: `Platform connection ${id} deleted successfully` };
  }

  private decryptConnectionTokens(
    connection: PlatformConnection,
  ): PlatformConnection {
    return {
      ...connection,
      accessToken: EncryptionUtil.decrypt(
        connection.accessToken,
        this.encryptionKey,
      ),
      refreshToken: EncryptionUtil.decrypt(
        connection.refreshToken,
        this.encryptionKey,
      ),
    };
  }
}
