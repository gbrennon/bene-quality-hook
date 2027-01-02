import { ApplicationContainer } from "../infrastructure/di/application-container";

export class CompositionRoot {
  private readonly container = new ApplicationContainer();

  getCreateOrderService() {
    return this.container.createOrderService;
  }
}
