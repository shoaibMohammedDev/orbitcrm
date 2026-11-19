jest.mock("@nestjs/common", () => {
  const identityDecorator = () => () => undefined;

  const methodDecorator = () => () => undefined;

  return {
    BadRequestException: class BadRequestException extends Error {},
    Body: () => identityDecorator,
    Controller: () => (target: unknown) => target,
    Get: methodDecorator,
    Inject: () => identityDecorator,
    Injectable: () => (target: unknown) => target,
    Logger: class Logger {},
    Post: methodDecorator,
    Query: () => identityDecorator,
    Req: () => identityDecorator,
    Res: () => identityDecorator,
    UnauthorizedException: class UnauthorizedException extends Error {},
    UseGuards: () => identityDecorator,
    createParamDecorator: () => identityDecorator,
  };
});

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigService {},
}));
