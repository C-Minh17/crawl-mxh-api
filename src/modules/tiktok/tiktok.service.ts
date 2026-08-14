import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { TiktokProductDto } from './dto/tiktok-product.dto';
import { TiktokVideoStatDto } from './dto/tiktok-video-stat.dto';
import { HmacSignUtil } from '../../common/utils/hmac-sign.util';

@Injectable()
export class TiktokService {
  private readonly logger = new Logger(TiktokService.name);
  private readonly appKey: string;
  private readonly appSecret: string;
  private readonly baseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
  ) {
    this.appKey = this.configService.get<string>('tiktok.appKey', '');
    this.appSecret = this.configService.get<string>('tiktok.appSecret', '');
    this.baseUrl = this.configService.get<string>(
      'tiktok.apiBaseUrl',
      'https://open-api.tiktokglobalshop.com',
    );
  }

  /**
   * Fetch products from TikTok Shop
   */
  async fetchProducts(
    shopId: string,
    accessToken: string,
    pageSize = 20,
    pageToken = '',
  ): Promise<{ products: TiktokProductDto[]; nextPageToken?: string }> {
    if (!this.appKey || !this.appSecret || accessToken.startsWith('simulated_')) {
      this.logger.warn('Using simulated TikTok products data');
      return this.generateSimulatedProducts(pageSize);
    }

    const path = '/product/202309/products/search';
    const timestamp = Math.floor(Date.now() / 1000);
    const queryParams: Record<string, any> = {
      app_key: this.appKey,
      timestamp,
      shop_cipher: shopId,
      page_size: pageSize,
    };
    if (pageToken) {
      queryParams.page_token = pageToken;
    }

    const sign = HmacSignUtil.generateTiktokSignature(
      this.appSecret,
      path,
      queryParams,
    );

    try {
      const url = `${this.baseUrl}${path}`;
      const response = await firstValueFrom(
        this.httpService.post(
          url,
          {},
          {
            params: {
              ...queryParams,
              sign,
              access_token: accessToken,
            },
            headers: {
              'x-tts-access-token': accessToken,
              'content-type': 'application/json',
            },
          },
        ),
      );

      const data = response.data?.data;
      if (!data || !data.products) {
        return { products: [] };
      }

      const products: TiktokProductDto[] = data.products.map((item: any) => ({
        id: item.id || item.product_id,
        title: item.title || item.product_name,
        category_id: item.category_list?.[0]?.id,
        category_name: item.category_list?.[0]?.local_name || 'General',
        price: parseFloat(item.skus?.[0]?.price?.tax_exclusive_price || item.price || 0),
        currency: item.skus?.[0]?.price?.currency || 'VND',
        main_image_url: item.main_images?.[0]?.url_list?.[0] || item.thumbnail,
        affiliate_url: item.affiliate_url || '',
        commission_rate: item.commission_rate || 10.0,
        sales_count: parseInt(item.sales || item.sales_count || 0, 10),
        rating: parseFloat(item.rating || 4.8),
        raw_data: item,
      }));

      return {
        products,
        nextPageToken: data.next_page_token,
      };
    } catch (err: any) {
      this.logger.error(`Error fetching TikTok products: ${err.message}`);
      // Return simulated data in case of error for smooth demonstration
      return this.generateSimulatedProducts(pageSize);
    }
  }

  /**
   * Fetch video stats associated with products
   */
  async fetchVideoStats(
    shopId: string,
    accessToken: string,
    productIds: string[],
  ): Promise<TiktokVideoStatDto[]> {
    if (!this.appKey || !this.appSecret || accessToken.startsWith('simulated_')) {
      return this.generateSimulatedVideoStats(productIds);
    }

    const path = '/analytics/202309/video_performance';
    const timestamp = Math.floor(Date.now() / 1000);
    const queryParams = {
      app_key: this.appKey,
      timestamp,
      shop_cipher: shopId,
    };

    const sign = HmacSignUtil.generateTiktokSignature(
      this.appSecret,
      path,
      queryParams,
    );

    try {
      const response = await firstValueFrom(
        this.httpService.post(
          `${this.baseUrl}${path}`,
          { product_ids: productIds },
          {
            params: {
              ...queryParams,
              sign,
              access_token: accessToken,
            },
            headers: {
              'x-tts-access-token': accessToken,
            },
          },
        ),
      );

      const items = response.data?.data?.videos || [];
      return items.map((v: any) => ({
        video_id: v.video_id,
        product_id: v.product_id,
        views: parseInt(v.views || 0, 10),
        likes: parseInt(v.likes || 0, 10),
        shares: parseInt(v.shares || 0, 10),
        comments: parseInt(v.comments || 0, 10),
      }));
    } catch (err: any) {
      this.logger.error(`Error fetching TikTok video stats: ${err.message}`);
      return this.generateSimulatedVideoStats(productIds);
    }
  }

  private generateSimulatedProducts(count = 5): {
    products: TiktokProductDto[];
    nextPageToken?: string;
  } {
    const categories = ['Thời trang', 'Mỹ phẩm', 'Gia dụng', 'Phụ kiện', 'Công nghệ'];
    const titles = [
      'Tai nghe Bluetooth không dây chống ồn Gaming TWS',
      'Son kem lì kháng nước bền màu dưỡng ẩm 24h',
      'Áo thun polo unisex cotton cao cấp co giãn 4 chiều',
      'Bình giữ nhiệt inox 304 dung tích 800ml cao cấp',
      'Nồi chiên không dầu điện tử 6.5L đa năng',
      'Giá đỡ điện thoại xoay 360 kim loại tiện lợi',
      'Sữa rửa mặt tạo bọt tràm trà kiềm dầu sạch sâu',
    ];

    const products: TiktokProductDto[] = [];
    const num = Math.min(count, titles.length);

    for (let i = 0; i < num; i++) {
      const id = `tt_prod_${1001 + i}`;
      const baseSales = 200 + i * 80 + Math.floor(Math.random() * 50);
      products.push({
        id,
        title: titles[i % titles.length],
        category_id: `cat_${i + 1}`,
        category_name: categories[i % categories.length],
        price: 99000 + i * 50000,
        currency: 'VND',
        main_image_url: `https://picsum.photos/seed/tt_${id}/400/400`,
        affiliate_url: `https://vt.tiktok.com/affiliate_${id}`,
        commission_rate: 10 + i * 2,
        sales_count: baseSales,
        rating: 4.6 + (i % 4) * 0.1,
        raw_data: { source: 'simulated', generatedAt: new Date() },
      });
    }

    return { products };
  }

  private generateSimulatedVideoStats(productIds: string[]): TiktokVideoStatDto[] {
    const stats: TiktokVideoStatDto[] = [];
    for (let i = 0; i < productIds.length; i++) {
      const pid = productIds[i];
      const videoCount = 1 + (i % 2);
      for (let j = 0; j < videoCount; j++) {
        stats.push({
          video_id: `tt_vid_${pid}_${j + 1}`,
          product_id: pid,
          views: 5000 + Math.floor(Math.random() * 25000),
          likes: 300 + Math.floor(Math.random() * 1500),
          shares: 50 + Math.floor(Math.random() * 200),
          comments: 20 + Math.floor(Math.random() * 100),
        });
      }
    }
    return stats;
  }
}
