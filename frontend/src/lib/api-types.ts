/** Respuesta paginada estándar de Laravel (ResourceCollection + paginate()). */
export interface PaginatedResponse<T, M = object> {
  data: T[]
  links: {
    first: string | null
    last: string | null
    prev: string | null
    next: string | null
  }
  meta: {
    current_page: number
    from: number | null
    last_page: number
    per_page: number
    to: number | null
    total: number
  } & M
}

/** Respuesta de un JsonResource individual. */
export interface ResourceResponse<T> {
  data: T
}
