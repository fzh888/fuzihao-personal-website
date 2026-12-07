interface CredentialKind {
  type: string;
}

export function resolveCredentialGroups<T extends CredentialKind>(
  databaseItems: readonly T[],
  fallbackItems: readonly T[],
  databaseFailed: boolean
) {
  const source = databaseFailed ? fallbackItems : databaseItems;
  return {
    awards: source.filter((item) => item.type === 'award'),
    certs: source.filter((item) => item.type === 'certificate'),
  };
}
