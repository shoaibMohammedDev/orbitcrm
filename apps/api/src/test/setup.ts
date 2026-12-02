import "reflect-metadata";

jest.mock("@nestjs/common", () => {
  const identityDecorator = () => () => undefined;

  const methodDecorator = () => () => undefined;

  const metadataDecorator = (target: unknown) => target;
  const guardDecorator = (
    target: unknown,
    _key?: unknown,
    descriptor?: PropertyDescriptor,
  ): unknown => descriptor ?? target;

  return {
    BadRequestException: class BadRequestException extends Error {},
    ForbiddenException: class ForbiddenException extends Error {},
    ServiceUnavailableException: class ServiceUnavailableException extends Error {},
    Body: () => identityDecorator,
    Controller: () => (target: unknown) => target,
    Delete: methodDecorator,
    Get: methodDecorator,
    Global: () => (target: unknown) => target,
    Headers: () => identityDecorator,
    HttpException: class HttpException extends Error {},
    HttpStatus: { TOO_MANY_REQUESTS: 429 },
    Inject: () => identityDecorator,
    Injectable: () => (target: unknown) => target,
    Logger: class Logger {
      error(): void {}
      log(): void {}
      warn(): void {}
    },
    Module: () => (target: unknown) => target,
    NotFoundException: class NotFoundException extends Error {},
    Param: () => identityDecorator,
    Patch: methodDecorator,
    Post: methodDecorator,
    Query: () => identityDecorator,
    Req: () => identityDecorator,
    Res: () => identityDecorator,
    SetMetadata: () => metadataDecorator,
    UnauthorizedException: class UnauthorizedException extends Error {},
    UseGuards: () => guardDecorator,
    createParamDecorator: () => identityDecorator,
  };
});

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigService {},
}));

jest.mock("@nestjs/core", () => ({
  APP_GUARD: "APP_GUARD",
  Reflector: class Reflector {},
}));
