export default () => ({
  port: parseInt(process.env.PORT || '3000', 10),
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'postgres',
    name: process.env.DB_NAME || 'crawl_db',
  },
  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
    password: process.env.REDIS_PASSWORD || undefined,
  },
  security: {
    encryptionKey:
      process.env.ENCRYPTION_KEY || 'default_32_bytes_super_secret_encryption_key',
  },
  tiktok: {
    appKey: process.env.TIKTOK_APP_KEY || '',
    appSecret: process.env.TIKTOK_APP_SECRET || '',
    apiBaseUrl: process.env.TIKTOK_API_BASE_URL || 'https://open-api.tiktokglobalshop.com',
  },
  shopee: {
    partnerId: process.env.SHOPEE_PARTNER_ID || '',
    partnerKey: process.env.SHOPEE_PARTNER_KEY || '',
    appId: process.env.SHOPEE_APP_ID || '',
    appSecret: process.env.SHOPEE_APP_SECRET || '',
    apiBaseUrl: process.env.SHOPEE_API_BASE_URL || 'https://partner.shopeemobile.com',
  },
  sync: {
    cronSchedule: process.env.SYNC_CRON_SCHEDULE || '0 */2 * * *', // every 2 hours
  },
});
