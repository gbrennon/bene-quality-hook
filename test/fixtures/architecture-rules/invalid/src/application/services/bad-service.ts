import { CreateOrderInboundPort } from "../ports/inbound/bad-port";

type LocalOrderRepositoryOutboundPort = {
  saveOrder(): Promise<void>;
};

type PostgresOrderRepositoryAdapter = {
  saveOrder(): Promise<void>;
};

export class BadService {
  constructor(
    private readonly repository: PostgresOrderRepositoryAdapter,
    private readonly outboundPort: LocalOrderRepositoryOutboundPort,
  ) {}

  usePort(port: CreateOrderInboundPort): void {
    void port;
  }
}
