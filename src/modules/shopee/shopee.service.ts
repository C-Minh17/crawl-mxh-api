import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { ShopeeProductDto } from './dto/shopee-product.dto';
import { HmacSignUtil } from '../../common/utils/hmac-sign.util';

@Injectable()
export class ShopeeService {
  private readonly logger = new Logger(ShopeeService.name);
  private readonly partnerId: string;
  private readonly partnerKey: string;
  private readonly baseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.partnerId = this.configService.get<string>('shopee.partnerId', '');
    this.partnerKey = this.configService.get<string>('shopee.partnerKey', '');
    this.baseUrl = this.configService.get<string>(
      'shopee.apiBaseUrl',
      'https://partner.shopeemobile.com',
    );
  }

  /**
   * Fetch products / affiliate products from Shopee
   */
  async fetchProducts(
    shopId: string,
    accessToken: string,
    pageSize = 20,
    offset = 0,
  ): Promise<{ products: ShopeeProductDto[]; hasMore?: boolean }> {
    if (!this.partnerId || !this.partnerKey || accessToken.startsWith('simulated_')) {
      this.logger.warn('Using simulated Shopee products data');
      return this.generateSimulatedProducts(pageSize);
    }

    const path = '/api/v2/product/get_item_list';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = HmacSignUtil.generateShopeeSignature(
      this.partnerKey,
      this.partnerId,
      path,
      timestamp,
      accessToken,
      shopId,
    );

    const url = `${this.baseUrl}${path}`;
    const params = {
      partner_id: parseInt(this.partnerId, 10),
      timestamp,
      access_token: accessToken,
      shop_id: parseInt(shopId, 10),
      sign,
      offset,
      page_size: pageSize,
      item_status: 'NORMAL',
    };

    try {
      const response = await firstValueFrom(this.httpService.get(url, { params }));
      const data = response.data?.response;

      if (!data || !data.item) {
        return { products: [] };
      }

      const itemIds = data.item.map((i: any) => i.item_id);
      const itemsDetail = await this.fetchItemBaseInfo(
        shopId,
        accessToken,
        itemIds,
      );

      return {
        products: itemsDetail,
        hasMore: data.has_next_page,
      };
    } catch (err: any) {
      this.logger.error(`Error fetching Shopee products: ${err.message}`);
      return this.generateSimulatedProducts(pageSize);
    }
  }

  /**
   * Fetch item detailed base info
   */
  private async fetchItemBaseInfo(
    shopId: string,
    accessToken: string,
    itemIds: number[],
  ): Promise<ShopeeProductDto[]> {
    if (!itemIds.length) return [];

    const path = '/api/v2/product/get_item_base_info';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = HmacSignUtil.generateShopeeSignature(
      this.partnerKey,
      this.partnerId,
      path,
      timestamp,
      accessToken,
      shopId,
    );

    const url = `${this.baseUrl}${path}`;
    const params = {
      partner_id: parseInt(this.partnerId, 10),
      timestamp,
      access_token: accessToken,
      shop_id: parseInt(shopId, 10),
      sign,
      item_id_list: itemIds.join(','),
    };

    try {
      const response = await firstValueFrom(this.httpService.get(url, { params }));
      const items = response.data?.response?.item_list || [];

      return items.map((item: any) => ({
        id: String(item.item_id),
        title: item.item_name,
        category_id: String(item.category_id || ''),
        category_name: 'Shopee Item',
        price: parseFloat(item.price_info?.[0]?.original_price || item.price || 0),
        currency: item.price_info?.[0]?.currency || 'VND',
        main_image_url: item.image?.image_url_list?.[0] || '',
        affiliate_url: `https://shopee.vn/product/${shopId}/${item.item_id}`,
        commission_rate: 8.5,
        sales_count: parseInt(item.sold || item.historical_sold || 0, 10),
        rating: parseFloat(item.item_rating?.rating_star || 4.9),
        raw_data: item,
      }));
    } catch (err: any) {
      this.logger.error(`Error fetching Shopee item base info: ${err.message}`);
      return [];
    }
  }

  private generateSimulatedProducts(count = 5): {
    products: ShopeeProductDto[];
    hasMore?: boolean;
  } {
    const categories = ['Thời trang', 'Gia dụng', 'Điện tử', 'Làm đẹp', 'Đời sống'];
    const titles = [
      'Bàn phím cơ không dây Bluetooth RGB Hot-swap',
      'Chuột không dây công thái học pin sạc siêu bền',
      'Đèn LED để bàn chống cận thị 3 chế độ sáng',
      'Quạt tích điện cầm tay mini pin khủng 5000mAh',
      'Cáp sạc nhanh Type-C to Lightning bọc dù 20W',
      'Kem chống nắng kiềm dầu nâng tone tự nhiên 50ml',
      'Kệ để đồ đa năng gấp gọn 4 tầng có bánh xe',
    ];

    const products: ShopeeProductDto[] = [];
    const num = Math.min(count, titles.length);

    for (let i = 0; i < num; i++) {
      const id = `shopee_item_${2001 + i}`;
      const baseSales = 350 + i * 110 + Math.floor(Math.random() * 80);
      products.push({
        id,
        title: titles[i % titles.length],
        category_id: `shopee_cat_${i + 1}`,
        category_name: categories[i % categories.length],
        price: 89000 + i * 45000,
        currency: 'VND',
        main_image_url: `https://picsum.photos/seed/shopee_${id}/400/400`,
        affiliate_url: `https://shope.ee/affiliate_${id}`,
        commission_rate: 8.0 + (i % 3) * 1.5,
        sales_count: baseSales,
        rating: 4.7 + (i % 3) * 0.1,
        raw_data: { source: 'simulated', generatedAt: new Date() },
      });
    }

    return { products, hasMore: false };
  }
}
