import { OrderRepositoryOutboundPort } from "../../application/ports/outbound/order-repository-outbound-port";

export class PostgresOrderRepositoryAdapter implements OrderRepositoryOutboundPort {
  async saveOrder(): Promise<void> {}
}
