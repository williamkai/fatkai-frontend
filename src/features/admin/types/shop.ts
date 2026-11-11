/** Shop 商品分類（Admin 清單含已停用項目） */
export interface AdminProductCategory {
  id: number
  name: string
  sort_order: number
  is_active: boolean
}

export interface AdminProductCategoryCreate {
  name: string
  sort_order?: number
  is_active?: boolean
}

export interface AdminProductCategoryUpdate {
  name?: string
  sort_order?: number
  is_active?: boolean
}

/** 商品分類表單值；新增與編輯共用 */
export interface ProductCategoryFormValue {
  name: string
  sort_order: number
  is_active: boolean
}
