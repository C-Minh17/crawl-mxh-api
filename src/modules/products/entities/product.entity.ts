import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
  Index,
  OneToMany,
} from 'typeorm';
import { PlatformType } from '../../../common/enums/platform-type.enum';
import { ProductSnapshot } from './product-snapshot.entity';
import { VideoStat } from './video-stat.entity';
import { TrendScore } from '../../trending/entities/trend-score.entity';

@Entity('products')
@Unique(['platform', 'externalProductId'])
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: PlatformType,
  })
  @Index('idx_products_platform')
  platform: PlatformType;

  @Column({ name: 'external_product_id', length: 128 })
  externalProductId: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'varchar', length: 128, nullable: true })
  @Index('idx_products_category')
  category: string;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  price: number;

  @Column({ type: 'varchar', length: 8, default: 'VND' })
  currency: string;

  @Column({ name: 'thumbnail_url', type: 'text', nullable: true })
  thumbnailUrl: string;

  @Column({ name: 'affiliate_link', type: 'text', nullable: true })
  affiliateLink: string;

  @Column({
    name: 'commission_rate',
    type: 'numeric',
    precision: 5,
    scale: 2,
    nullable: true,
  })
  commissionRate: number;

  @Column({ name: 'sales_count', type: 'integer', default: 0 })
  salesCount: number;

  @Column({ type: 'numeric', precision: 3, scale: 2, nullable: true })
  rating: number;

  @Column({ name: 'raw_data', type: 'jsonb', nullable: true })
  rawData: any;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @OneToMany(() => ProductSnapshot, (snapshot) => snapshot.product)
  snapshots: ProductSnapshot[];

  @OneToMany(() => VideoStat, (videoStat) => videoStat.product)
  videoStats: VideoStat[];

  @OneToMany(() => TrendScore, (trendScore) => trendScore.product)
  trendScores: TrendScore[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
