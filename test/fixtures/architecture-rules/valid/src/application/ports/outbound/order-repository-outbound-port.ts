export interface OrderRepositoryOutboundPort {
  saveOrder(): Promise<void>;
}
