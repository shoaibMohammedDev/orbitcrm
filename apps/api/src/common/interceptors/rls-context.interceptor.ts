import {
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  InternalServerErrorException,
  type NestInterceptor,
} from "@nestjs/common";
import { defer, from, lastValueFrom, type Observable } from "rxjs";

import type { RequestWithSession } from "../auth/session-auth.guard";
import { RlsContext } from "../tenancy/rls-context";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/*
 * Establishes the tenant context for the request. Guards run before interceptors in
 * Nest, so the global SessionAuthGuard has already attached authSession to the request.
 *
 * The PostgreSQL GUC is set transaction-locally by TenantPrisma immediately before each
 * tenant query, on the same pinned connection. Setting it here with $executeRaw would be
 * discarded when the pooled connection is returned to the pool.
 */
@Injectable()
export class RlsContextInterceptor implements NestInterceptor {
  constructor(@Inject(RlsContext) private readonly rls: RlsContext) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<RequestWithSession>();
    const workspaceId = request.authSession?.activeWorkspace?.id;

    // Public routes, unauthenticated requests, and the pre-workspace-selection state
    // have no tenant context. No RLS-backed tenant route is reachable in those states:
    // the @CurrentWorkspace decorator throws before the service is called.
    if (!workspaceId) {
      return next.handle();
    }

    if (!UUID_RE.test(workspaceId)) {
      throw new InternalServerErrorException("Invalid workspace context");
    }

    return defer(() =>
      from(
        this.rls.run(workspaceId, () => lastValueFrom(next.handle(), { defaultValue: undefined })),
      ),
    );
  }
}
