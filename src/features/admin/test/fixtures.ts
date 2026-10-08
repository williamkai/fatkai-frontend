import { UserRole } from '@/core/types'
import type {
  AdminExerciseItem,
  AdminFileItem,
  AdminFoodItem,
  AdminNoteListItem,
  AdminNoteReviewDetail,
  AdminUserItem,
  GenerationParams,
  ImageTransformModelInventory,
  ImageTransformStyleAdminRead,
  RoleItem,
  SystemModuleItem,
  UserModuleAccessItem,
} from '../types'

export function createAdminExercise(overrides: Partial<AdminExerciseItem> = {}): AdminExerciseItem {
  return {
    client_uuid: 'admin-exercise-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    creator_id: null,
    description: '保持肩胛後收',
    exercise_type: '槓鈴',
    id: 3,
    image_url: null,
    is_public: true,
    name: '平板槓鈴臥推',
    parent_id: null,
    part: '胸',
    ...overrides,
  }
}

export function createAdminFood(overrides: Partial<AdminFoodItem> = {}): AdminFoodItem {
  return {
    client_uuid: 'admin-food-client-uuid-1',
    updated_at: '2026-01-01T00:00:00Z',
    brand: null,
    vendors: [],
    category_id: null,
    category_name: null,
    manufacturer: null,
    source_label: null,
    caffeine: null,
    allergens: null,
    calories: 165,
    carbohydrates: 0,
    creator_id: null,
    description: null,
    display_title: '雞胸肉',
    fat: 3.6,
    fiber: null,
    id: 5,
    image_url: null,
    is_public: true,
    name: '雞胸肉',
    parent_id: null,
    protein: 31,
    saturated_fat: null,
    serving_amount: 100,
    serving_unit: 'g',
    sodium: null,
    sugar: null,
    total_servings: 1,
    trans_fat: null,
    ...overrides,
  }
}

export function createAdminFile(overrides: Partial<AdminFileItem> = {}): AdminFileItem {
  return {
    created_at: '2026-07-25T00:00:00Z',
    file_type: 'image/png',
    filename: 'cover.png',
    id: 9,
    is_bound: false,
    purpose: 'attachment',
    url: '/uploads/cover.png',
    ...overrides,
  }
}

/** 審核佇列與公開筆記列表共用同一份形狀（AdminNoteListItem），此 fixture 兩者皆可用。 */
export function createAdminNoteListItem(
  overrides: Partial<AdminNoteListItem> = {},
): AdminNoteListItem {
  return {
    author_nickname: '申請者暱稱',
    content_preview: '這是一篇申請公開的筆記內容摘要',
    cover_image_url: null,
    created_at: '2026-07-25T00:00:00Z',
    id: 1,
    tags: ['筆記'],
    title: '申請公開的筆記',
    updated_at: '2026-07-25T00:00:00Z',
    user_id: 42,
    ...overrides,
  }
}

export function createAdminNoteReviewDetail(
  overrides: Partial<AdminNoteReviewDetail> = {},
): AdminNoteReviewDetail {
  return {
    author_nickname: '申請者暱稱',
    content: '# 標題\n\n完整的 Markdown 內容',
    created_at: '2026-07-25T00:00:00Z',
    id: 1,
    images: [],
    tags: ['筆記'],
    title: '申請公開的筆記',
    updated_at: '2026-07-25T00:00:00Z',
    user_id: 42,
    ...overrides,
  }
}

export function createAdminRole(overrides: Partial<RoleItem> = {}): RoleItem {
  return {
    display_name: '一般使用者',
    id: 2,
    is_default: true,
    name: UserRole.USER,
    permissions: [],
    ...overrides,
  }
}

export function createSystemModule(overrides: Partial<SystemModuleItem> = {}): SystemModuleItem {
  return {
    code: 'FINANCE',
    description: '記帳與財務分析',
    id: 6,
    is_active: true,
    name: '記帳理財',
    ...overrides,
  }
}

export function createModuleAccess(
  overrides: Partial<UserModuleAccessItem> = {},
): UserModuleAccessItem {
  return {
    admin_note: null,
    created_at: '2026-07-25T00:00:00Z',
    email: 'member@example.com',
    id: 11,
    module_code: 'FINANCE',
    module_id: 6,
    module_name: '記帳理財',
    status: 'pending',
    updated_at: '2026-07-25T00:00:00Z',
    user_id: 7,
    username: 'member',
    ...overrides,
  }
}

export function createAdminUser(overrides: Partial<AdminUserItem> = {}): AdminUserItem {
  return {
    created_at: '2026-07-25T00:00:00Z',
    email: 'member@example.com',
    id: 7,
    is_active: true,
    module_access: [],
    profile: null,
    role_id: 2,
    role_name: UserRole.USER,
    user_uuid: 'member-uuid',
    username: 'member',
    ...overrides,
  }
}

export function createGenerationParams(
  overrides: Partial<GenerationParams> = {},
): GenerationParams {
  return {
    base_model: 'anything-v5.safetensors',
    loras: [{ file: 'flat-color.safetensors', scale: 0.8 }],
    prompt: 'anime style, clean lineart',
    negative_prompt: 'lowres',
    strength: 0.5,
    steps: 25,
    guidance_scale: 7.5,
    size: 512,
    seed: null,
    clip_skip: 2,
    scheduler: 'dpmpp_2m_karras',
    ...overrides,
  }
}

export function createImageTransformStyle(
  overrides: Partial<ImageTransformStyleAdminRead> = {},
): ImageTransformStyleAdminRead {
  return {
    id: 1,
    code: 'cartoon',
    name: '動畫風格',
    description: '日系動畫的平塗色塊與乾淨線條',
    is_active: true,
    sort_order: 0,
    params: createGenerationParams(),
    created_at: '2026-09-26T00:00:00Z',
    updated_at: '2026-09-26T00:00:00Z',
    ...overrides,
  }
}

export function createModelInventory(
  overrides: Partial<ImageTransformModelInventory> = {},
): ImageTransformModelInventory {
  return {
    worker_online: true,
    updated_at: '2026-09-26T00:00:00Z',
    models: [
      {
        filename: 'anything-v5.safetensors',
        kind: 'checkpoint',
        base: 'sd15',
        size_bytes: 2_132_000_000,
        suggested_tags: [],
      },
      {
        filename: 'sdxl-base.safetensors',
        kind: 'checkpoint',
        base: 'sdxl',
        size_bytes: 6_938_000_000,
        suggested_tags: [],
      },
      {
        filename: 'flat-color.safetensors',
        kind: 'lora',
        base: 'sd15',
        size_bytes: 37_000_000,
        suggested_tags: ['flat color', 'lineart'],
      },
      {
        filename: 'mystery.safetensors',
        kind: 'lora',
        base: 'unknown',
        size_bytes: 10_000_000,
        suggested_tags: [],
      },
    ],
    ...overrides,
  }
}
