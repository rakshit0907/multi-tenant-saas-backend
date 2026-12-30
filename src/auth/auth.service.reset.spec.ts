jest.mock('@nestjs/config', () => ({ ConfigService: class ConfigService {} }));

import { createHash } from 'crypto';
import { AuthService } from './auth.service';

describe('AuthService.resetPassword', () => {
  const usersService = {
    findByPasswordResetTokenHash: jest.fn(),
    save: jest.fn(),
  };

  let service: AuthService;

  beforeEach(() => {
    jest.resetAllMocks();
    service = new AuthService(
      usersService as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
  });

  it('records when the password changed so old sessions end', async () => {
    const user = {
      password: 'old-hash',
      passwordResetToken: 'hash',
      passwordResetExpiresAt: new Date(Date.now() + 60_000),
      passwordChangedAt: null as Date | null,
    };
    usersService.findByPasswordResetTokenHash.mockResolvedValue(user);

    const before = Date.now();
    await service.resetPassword('my-token', 'new-password-123');

    expect(usersService.findByPasswordResetTokenHash).toHaveBeenCalledWith(
      createHash('sha256').update('my-token').digest('hex'),
    );
    expect(usersService.save).toHaveBeenCalledWith(user);
    expect(user.passwordChangedAt).toBeInstanceOf(Date);
    expect(user.passwordChangedAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect(user.password).not.toBe('old-hash');
    expect(user.passwordResetToken).toBeNull();
    expect(user.passwordResetExpiresAt).toBeNull();
  });

  it('rejects an expired reset token without changing anything', async () => {
    usersService.findByPasswordResetTokenHash.mockResolvedValue({
      passwordResetExpiresAt: new Date(Date.now() - 1000),
    });

    await expect(
      service.resetPassword('my-token', 'new-password-123'),
    ).rejects.toThrow('Invalid or expired password reset token');
    expect(usersService.save).not.toHaveBeenCalled();
  });
});