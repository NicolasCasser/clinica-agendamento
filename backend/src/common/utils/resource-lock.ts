import type { EntityManager } from 'typeorm';

/**
 * Serializa operações concorrentes sobre um mesmo recurso dentro da transação.
 * O lock é liberado automaticamente no commit ou rollback.
 */
export async function acquireResourceLock(
  manager: EntityManager,
  resourceKey: string,
): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtext($1)::bigint)', [
    resourceKey,
  ]);
}

export function professionalLockKey(professionalId: string): string {
  return `professional:${professionalId}`;
}

export function patientLockKey(patientId: string): string {
  return `patient:${patientId}`;
}
