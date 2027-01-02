import { CreateOrderInboundPort } from "../ports/inbound/create-order-inbound-port";

type PostgresOrderRepositoryAdapter = {
  saveOrder(): Promise<void>;
};

export class BadService {
  constructor(private readonly repository: PostgresOrderRepositoryAdapter) {}

  usePort(port: CreateOrderInboundPort): void {
    void port;
  }
}
