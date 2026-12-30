import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { WorkspaceMember } from '../tenant/workspace-member.entity';
import { User } from '../users/user.entity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(WorkspaceMember)
    private readonly workspaceMemberRepo: Repository<WorkspaceMember>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: any) {
    const userId = payload.userId;
    const tenantId = payload.tenantId;

    if (!userId || !tenantId) {
      throw new UnauthorizedException('Invalid authentication token');
    }

    const membership = await this.workspaceMemberRepo.findOne({
      where: {
        user: {
          id: userId,
        },
        tenant: {
          id: tenantId,
        },
      },
    });

    if (!membership) {
      throw new UnauthorizedException(
        'You are no longer a member of this workspace',
      );
    }

    const user = await this.userRepo.findOne({
      where: { id: userId },
      select: { id: true, passwordChangedAt: true },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid authentication token');
    }

    // Reject tokens issued before the last password change.
    // The token's "iat" is in whole seconds, so compare in seconds.
    if (user.passwordChangedAt && typeof payload.iat === 'number') {
      const changedAtSeconds = Math.floor(
        user.passwordChangedAt.getTime() / 1000,
      );

      if (payload.iat < changedAtSeconds) {
        throw new UnauthorizedException(
          'Your session has ended. Please log in again.',
        );
      }
    }

    return {
      userId,
      tenantId,
      role: payload.role,

      // Important: use the current DB role,
      // not the potentially stale JWT role.
      workspaceRole: membership.role,
    };
  }
}