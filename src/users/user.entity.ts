import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
} from 'typeorm';
import { Tenant } from '../tenant/tenant.entity';
import { Role } from '../common/enums/role.enum';
import { OneToMany } from 'typeorm';
import { ProjectMember } from '../project-members/project-member.entity';
import { WorkspaceMember } from '../tenant/workspace-member.entity';

@Entity()
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ unique: true })
  email!: string;

  @Column({ select: false })
  password!: string;

  @Column({ default: false })
  isEmailVerified!: boolean;

  @Column({ type: 'varchar', nullable: true, select: false })
  emailVerificationToken!: string | null;

  @Column({ type: 'timestamp', nullable: true, select: false })
  emailVerificationExpiresAt!: Date | null;

  @CreateDateColumn()
  created_at!: Date;

  @ManyToOne(() => Tenant, (tenant) => tenant.users)
  tenant!: Tenant;

  @Column({
    type: 'enum',
    enum: Role,
    default: Role.USER,
  })
  role!: Role;

  @Column({
    type: 'varchar',
    nullable: true,
    select: false,
  })
  passwordResetToken!: string | null;

  @Column({
    type: 'timestamp',
    nullable: true,
    select: false,
  })
  passwordResetExpiresAt!: Date | null;

  @Column({
    type: 'timestamptz',
    nullable: true,
    select: false,
  })
  passwordChangedAt!: Date | null;

  @OneToMany(() => ProjectMember, (member) => member.user)
  projects!: ProjectMember[];

  @OneToMany(() => WorkspaceMember, (member) => member.user)
  workspaceMemberships!: WorkspaceMember[];
}
