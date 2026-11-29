export const CLI_PROXY_TYPES = ['delegator', 'dispatcher'] as const;
export type CLIProxyType = typeof CLI_PROXY_TYPES[number];