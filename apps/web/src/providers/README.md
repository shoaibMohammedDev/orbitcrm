# Providers

Client-side React context providers live here. `QueryProvider` owns the shared TanStack Query
`QueryClient` and mounts React Query DevTools in development. Most server data is still fetched in
Server Components; feature hooks such as `useLeads` use TanStack Query for interactive client data
and mutations.
