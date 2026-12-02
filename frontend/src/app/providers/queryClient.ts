import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '../lib/api'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      // Don't hammer the API for errors that won't fix themselves.
      retry: (count, err) =>
        err instanceof ApiError && [400, 401, 403, 404].includes(err.status) ? false : count < 2,
    },
  },
})
