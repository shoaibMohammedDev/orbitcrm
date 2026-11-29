export interface JobEnvelope<T> {
  createdAt: string;
  id: string;
  payload: T;
  type: string;
}
