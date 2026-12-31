import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Tenant } from './tenant.entity';
import { User } from '../users/user.entity';
import { WorkspaceRole } from './workspace-role.enum';

export { WorkspaceRole };

@Entity()
@Unique(['tenant', 'user'])
export class WorkspaceMember {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne(() => Tenant, (tenant) => tenant.members, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  tenant!: Tenant;

  @ManyToOne(() => User, (user) => user.workspaceMemberships, {
    onDelete: 'CASCADE',
    nullable: false,
  })
  user!: User;

  @Column({
    type: 'enum',
    enum: WorkspaceRole,
    default: WorkspaceRole.MEMBER,
  })
  role!: WorkspaceRole;

  @CreateDateColumn()
  createdAt!: Date;
}
