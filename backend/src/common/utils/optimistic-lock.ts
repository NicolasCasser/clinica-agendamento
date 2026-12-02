import { ConflictException } from '@nestjs/common';

export function assertVersionMatches(
  currentVersion: number,
  requestedVersion: number,
): void {
  if (currentVersion !== requestedVersion) {
    throw new ConflictException(
      'O registro foi alterado por outra operação. Recarregue os dados e tente novamente.',
    );
  }
}
