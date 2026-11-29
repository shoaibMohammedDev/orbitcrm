export function recordHref(resourceType: string | null, resourceId: string | null): string | null {
  if (!resourceId) {
    return null;
  }

  const type = (resourceType ?? "").toLowerCase();

  if (type === "lead" || type === "leads") {
    return `/leads/${resourceId}`;
  }
  if (type === "contact" || type === "contacts") {
    return `/contacts/${resourceId}`;
  }
  if (type === "company" || type === "companies") {
    return `/companies/${resourceId}`;
  }
  if (type === "deal" || type === "deals") {
    return `/deals/${resourceId}`;
  }
  if (type === "activity" || type === "activities") {
    return "/activities";
  }
  if (type === "task" || type === "tasks") {
    return "/tasks";
  }

  return null;
}
