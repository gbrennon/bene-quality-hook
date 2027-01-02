import { CreateOrderInboundPort } from "../ports/inbound/create-order-inbound-port";
import { OrderRepositoryOutboundPort } from "../ports/outbound/order-repository-outbound-port";

export class CreateOrderApplicationService implements CreateOrderInboundPort {
  constructor(private readonly repository: OrderRepositoryOutboundPort) {}

  async createOrder(): Promise<void> {
    await this.repository.saveOrder();
  }
}
