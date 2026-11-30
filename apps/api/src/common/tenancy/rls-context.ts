import { AsyncLocalStorage } from "node:async_hooks";

import { Injectable } from "@nestjs/common";

interface RlsStore {
  workspaceId: string;
}

/**
 * Carries the active workspace through the async request chain. This stores only the
 * identifier; it does not touch the database and does not set a PostgreSQL GUC.
 */
@Injectable()
export class RlsContext {
  private readonly als = new AsyncLocalStorage<RlsStore>();

  run<T>(workspaceId: string, fn: () => Promise<T>): Promise<T> {
    return this.als.run({ workspaceId }, fn);
  }

  get workspaceId(): string | undefined {
    return this.als.getStore()?.workspaceId;
  }
}
