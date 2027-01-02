import { CreateOrderApplicationService } from "../../application/services/create-order-application-service";
import { PostgresOrderRepositoryAdapter } from "../adapters/postgres-order-repository-adapter";

export class ApplicationContainer {
  readonly createOrderService = new CreateOrderApplicationService(
    new PostgresOrderRepositoryAdapter(),
  );
}
