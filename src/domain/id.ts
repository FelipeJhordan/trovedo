/** Id local; não é segredo, só precisa não colidir no aparelho. */
export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
