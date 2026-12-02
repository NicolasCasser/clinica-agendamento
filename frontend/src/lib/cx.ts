/**
 * Junta classes condicionais sem depender de biblioteca externa.
 * Aceita `false | null | undefined` para condições desligadas.
 */
export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ')
}
