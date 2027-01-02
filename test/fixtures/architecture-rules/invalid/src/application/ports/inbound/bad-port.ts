export interface CreateOrderInboundPort {}

export class BadPort {
  execute(): void {}
}

enum BadPortMode {
  Create,
}

export function badPortFactory(): void {}

export const badPortValue = 1;

export let badMutablePortValue = 1;

export type BadPortAlias = string;
