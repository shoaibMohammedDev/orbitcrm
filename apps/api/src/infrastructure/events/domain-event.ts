/*
 * Shape of a domain event. This is a type contract only: the API has no event bus and no
 * dispatch implementation, so nothing in the current implementation publishes or consumes
 * these events.
 */
export interface DomainEvent {
  occurredAt: Date;
  type: string;
}
