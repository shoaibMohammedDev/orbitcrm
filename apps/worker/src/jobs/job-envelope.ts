/*
 * Structural contract for a job payload; timestamps are strings so the shape stays
 * serializable across process boundaries. This is a type definition only: the worker has no
 * serialization, validation, or dispatch implementation, and nothing in the current
 * implementation constructs these envelopes.
 */
export interface JobEnvelope<T> {
  createdAt: string;
  id: string;
  payload: T;
  type: string;
}
