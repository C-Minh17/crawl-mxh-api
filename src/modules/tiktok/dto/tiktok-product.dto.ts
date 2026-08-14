export interface TiktokProductDto {
  id: string;
  title: string;
  category_id?: string;
  category_name?: string;
  price: number;
  currency?: string;
  main_image_url?: string;
  affiliate_url?: string;
  commission_rate?: number;
  sales_count: number;
  rating?: number;
  raw_data?: any;
}
