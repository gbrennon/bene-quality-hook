import path from "node:path";
import { InfrastructureThing } from "../infrastructure/bad-inbound-implementation";
import type { CreateOrderInboundPort as InfrastructureType } from "../infrastructure/bad-inbound-implementation";

export const badPath = path.basename("order");
void InfrastructureThing;
