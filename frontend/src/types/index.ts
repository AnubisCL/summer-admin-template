/** 通用分页响应 */
export interface PageResponse<T> {
  list: T[]
  total: number
}

/** 通用 ID 主键资源 */
export interface IdLike {
  id: number
}
