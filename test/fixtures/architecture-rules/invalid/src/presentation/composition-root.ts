import type { CreateOrderInboundPort as InfrastructureType } from "../infrastructure/bad-inbound-implementation";

declare const CreateOrderApplicationService: new () => unknown;
declare const PostgresOrderRepositoryAdapter: new () => unknown;
declare const RuntimeConfig: new (environment: string) => unknown;

export class CompositionRoot {
  create() {
    const service = new CreateOrderApplicationService();
    const adapter = new PostgresOrderRepositoryAdapter();
    const config = new RuntimeConfig("production");
    return { service, adapter, config };
  }
}
