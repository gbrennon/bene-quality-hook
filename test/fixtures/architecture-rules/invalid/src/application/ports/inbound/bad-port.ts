export interface CreateOrderInboundPort {}

export class BadPort {
  execute(): void {}
}

enum BadPortMode {
  Create,
}
