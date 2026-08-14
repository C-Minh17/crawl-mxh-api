import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Product } from './product.entity';

@Entity('product_snapshots')
@Index('idx_snapshots_product_time', ['productId', 'capturedAt'])
export class ProductSnapshot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => Product, (product) => product.snapshots, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Column({ name: 'sales_count', type: 'integer', default: 0 })
  salesCount: number;

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  price: number;

  @Column({ name: 'video_views', type: 'bigint', default: 0 })
  videoViews: number;

  @Column({ name: 'video_count', type: 'integer', default: 0 })
  videoCount: number;

  @CreateDateColumn({ name: 'captured_at', type: 'timestamptz' })
  capturedAt: Date;
}
