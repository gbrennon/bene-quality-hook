import { CreateOrderInboundPort } from "../ports/inbound/bad-port";

type PostgresOrderRepositoryAdapter = {
  saveOrder(): Promise<void>;
};

export class BadService {
  constructor(private readonly repository: PostgresOrderRepositoryAdapter) {}

  usePort(port: CreateOrderInboundPort): void {
    void port;
  }
}
