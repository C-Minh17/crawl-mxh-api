import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { PlatformType } from '../../../common/enums/platform-type.enum';
import { SyncStatus } from '../../../common/enums/sync-status.enum';

@Entity('sync_logs')
export class SyncLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'enum',
    enum: PlatformType,
  })
  @Index('idx_sync_logs_platform')
  platform: PlatformType;

  @Column({
    type: 'enum',
    enum: SyncStatus,
  })
  @Index('idx_sync_logs_status')
  status: SyncStatus;

  @Column({ name: 'items_synced', type: 'integer', default: 0 })
  itemsSynced: number;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'finished_at', type: 'timestamptz', nullable: true })
  finishedAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
