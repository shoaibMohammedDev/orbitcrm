import type { ServerResponse } from "node:http";

import { Catch, type ArgumentsHost, type ExceptionFilter } from "@nestjs/common";

import { AuthError } from "../auth/auth.error";

@Catch(AuthError)
export class AuthErrorFilter implements ExceptionFilter {
  catch(error: AuthError, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<ServerResponse>();

    response.statusCode = error.status;
    response.setHeader("Content-Type", "application/json");
    response.end(JSON.stringify({ code: error.code, message: error.message }));
  }
}
