import "reflect-metadata";

jest.mock("@nestjs/common", () => {
  const identityDecorator = () => () => undefined;

  return {
    Inject: () => identityDecorator,
    Injectable: () => (target: unknown) => target,
    Logger: class Logger {
      error(): void {}
      log(): void {}
      warn(): void {}
    },
  };
});
