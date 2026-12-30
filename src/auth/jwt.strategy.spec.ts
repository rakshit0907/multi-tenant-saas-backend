jest.mock('@nestjs/config', () => ({ ConfigService: class ConfigService {} }));

// Load the tenant entities first: they import each other in a circle, and
// this order is the one that works (the app itself happens to load them so).
import '../tenant/tenant.entity';
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy session check', () => {
  const memberRepo = { findOne: jest.fn() };
  const userRepo = { findOne: jest.fn() };
  const config = { getOrThrow: () => 'test-secret' };

  const nowInSeconds = Math.floor(Date.now() / 1000);

  function payload(issuedAtSeconds: number) {
    return {
      userId: 'user-1',
      tenantId: 'tenant-1',
      role: 'user',
      iat: issuedAtSeconds,
    };
  }

  let strategy: JwtStrategy;

  beforeEach(() => {
    jest.resetAllMocks();
    memberRepo.findOne.mockResolvedValue({ role: 'OWNER' });
    strategy = new JwtStrategy(
      memberRepo as never,
      userRepo as never,
      config as never,
    );
  });

  it('accepts a token when the password has never been changed', async () => {
    userRepo.findOne.mockResolvedValue({ id: 'user-1', passwordChangedAt: null });

    await expect(strategy.validate(payload(nowInSeconds - 60))).resolves.toEqual(
      expect.objectContaining({ userId: 'user-1', tenantId: 'tenant-1' }),
    );
  });

  it('accepts a token issued after the password change', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'user-1',
      passwordChangedAt: new Date((nowInSeconds - 600) * 1000),
    });

    await expect(
      strategy.validate(payload(nowInSeconds - 60)),
    ).resolves.toBeDefined();
  });

  it('rejects a token issued before the password change', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'user-1',
      passwordChangedAt: new Date((nowInSeconds - 60) * 1000),
    });

    await expect(
      strategy.validate(payload(nowInSeconds - 600)),
    ).rejects.toThrow('Your session has ended. Please log in again.');
  });

  it('accepts a token issued in the same second as the change', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'user-1',
      passwordChangedAt: new Date(nowInSeconds * 1000 + 500),
    });

    await expect(strategy.validate(payload(nowInSeconds))).resolves.toBeDefined();
  });

  it('rejects a token for a user that no longer exists', async () => {
    userRepo.findOne.mockResolvedValue(null);

    await expect(strategy.validate(payload(nowInSeconds))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('still rejects someone who left the workspace', async () => {
    memberRepo.findOne.mockResolvedValue(null);

    await expect(strategy.validate(payload(nowInSeconds))).rejects.toThrow(
      'You are no longer a member of this workspace',
    );
    expect(userRepo.findOne).not.toHaveBeenCalled();
  });
});