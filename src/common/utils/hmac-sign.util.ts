import * as crypto from 'crypto';

export class HmacSignUtil {
  /**
   * General HMAC-SHA256 signer
   */
  static signSha256(secret: string, data: string): string {
    return crypto
      .createHmac('sha256', secret)
      .update(data)
      .digest('hex');
  }

  /**
   * TikTok Shop Open API Signature Algorithm (v2)
   * Base string = app_secret + path + sorted query parameters (key+value) + (json body if any) + app_secret
   */
  static generateTiktokSignature(
    appSecret: string,
    pathname: string,
    params: Record<string, any> = {},
    body: any = null,
  ): string {
    const filteredParams = { ...params };
    delete filteredParams['sign'];
    delete filteredParams['access_token'];

    // Sort parameters alphabetically by key
    const sortedKeys = Object.keys(filteredParams).sort();
    let paramString = '';
    for (const key of sortedKeys) {
      if (filteredParams[key] !== undefined && filteredParams[key] !== null) {
        paramString += `${key}${filteredParams[key]}`;
      }
    }

    let bodyString = '';
    if (body) {
      if (typeof body === 'object') {
        bodyString = JSON.stringify(body);
      } else {
        bodyString = String(body);
      }
    }

    const baseString = `${appSecret}${pathname}${paramString}${bodyString}${appSecret}`;
    return this.signSha256(appSecret, baseString);
  }

  /**
   * Shopee Open API Signature Algorithm (v2)
   * Base string: partner_id + path + timestamp + access_token + shop_id
   */
  static generateShopeeSignature(
    partnerKey: string,
    partnerId: string | number,
    path: string,
    timestamp: number,
    accessToken = '',
    shopId: string | number = '',
  ): string {
    let baseString = `${partnerId}${path}${timestamp}`;
    if (accessToken) {
      baseString += `${accessToken}`;
    }
    if (shopId) {
      baseString += `${shopId}`;
    }

    return this.signSha256(partnerKey, baseString);
  }

  /**
   * Shopee Affiliate Open API Signature Algorithm (GraphQL / REST format)
   * Base string: app_id + timestamp + payload + secret
   */
  static generateShopeeAffiliateSignature(
    secret: string,
    appId: string,
    timestamp: number,
    payload = '',
  ): string {
    const baseString = `${appId}${timestamp}${payload}${secret}`;
    return crypto.createHash('sha256').update(baseString).digest('hex');
  }
}
