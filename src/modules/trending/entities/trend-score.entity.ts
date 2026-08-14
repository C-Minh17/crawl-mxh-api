import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Product } from '../../products/entities/product.entity';

@Entity('trend_scores')
@Index('idx_trend_scores_product', ['productId', 'calculatedAt'])
@Index('idx_trend_scores_score', ['score'])
export class TrendScore {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => Product, (product) => product.trendScores, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ type: 'numeric', precision: 10, scale: 4 })
  score: number;

  @Column({
    name: 'sales_growth_rate',
    type: 'numeric',
    precision: 10,
    scale: 4,
    nullable: true,
  })
  salesGrowthRate: number;

  @Column({
    name: 'view_growth_rate',
    type: 'numeric',
    precision: 10,
    scale: 4,
    nullable: true,
  })
  viewGrowthRate: number;

  @Column({ type: 'varchar', length: 16, default: '24h' })
  period: string;

  @CreateDateColumn({ name: 'calculated_at', type: 'timestamptz' })
  calculatedAt: Date;
}
