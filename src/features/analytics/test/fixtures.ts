import type { ApiResponse } from '@/core/types'
import type {
  AnalyticsWorkoutDashboardResponse,
  AnalyticsWorkoutFilterMetadataResponse,
  AnalyticsWorkoutSetDetail,
  DietAnalyticsDailyRow,
  DietAnalyticsResponse,
  EnergyBalanceInsightsResponse,
  InsightsDailyPoint,
  InsightsGoalProgress,
} from '../types'

export interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason?: unknown) => void
}

export function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  let reject: (reason?: unknown) => void = () => undefined
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

export function createDietDaily(
  overrides: Partial<DietAnalyticsDailyRow> = {},
): DietAnalyticsDailyRow {
  return {
    target_date: '2026-07-01',
    total_calories: 2000,
    total_protein: 120,
    total_fat: 60,
    total_carbohydrates: 230,
    total_sodium: 1800,
    ...overrides,
  }
}

export function createDietAnalyticsResponse(
  overrides: Partial<DietAnalyticsResponse> = {},
): DietAnalyticsResponse {
  return {
    meta: {
      start_date: '2026-07-01',
      end_date: '2026-07-31',
      calendar_day_count: 31,
      logged_day_count: 1,
      log_coverage_ratio: 1 / 31,
    },
    daily: [createDietDaily()],
    stats: {
      avg_calories_per_logged_day: 2000,
      avg_protein_per_logged_day: 120,
      avg_fat_per_logged_day: 60,
      avg_carbohydrates_per_logged_day: 230,
      avg_sodium_per_logged_day: 1800,
    },
    by_month: [
      {
        year: 2026,
        month: 7,
        calendar_day_count: 31,
        logged_day_count: 1,
        log_coverage_ratio: 1 / 31,
        avg_calories_per_logged_day: 2000,
        avg_protein_per_logged_day: 120,
        avg_fat_per_logged_day: 60,
        avg_carbohydrates_per_logged_day: 230,
        avg_sodium_per_logged_day: 1800,
      },
    ],
    ...overrides,
  }
}

export function createInsightsDaily(
  overrides: Partial<InsightsDailyPoint> = {},
): InsightsDailyPoint {
  return {
    target_date: '2026-07-01',
    consumed_kcal: 2000,
    consumed_source: 'recorded',
    target_kcal: 2100,
    target_body_record_date: '2026-07-01',
    is_after_last_body: false,
    balance_kcal: -100,
    weight_kg: 70,
    projected_weight_kg: 70,
    formula_tdee_kcal: 2400,
    bmr_kcal: 1650,
    calibrated_target_kcal: 2050,
    ...overrides,
  }
}

export function createInsightsGoalProgress(
  overrides: Partial<InsightsGoalProgress> = {},
): InsightsGoalProgress {
  return {
    goal_status: 'in_progress',
    target_weight_kg: 65,
    start_weight_kg: 70,
    last_measured_weight_kg: 69,
    projected_weight_kg: 68.5,
    remaining_kg: 3.5,
    progress_ratio: 0.3,
    rate_from_weight_kg_per_week: -0.3,
    rate_from_energy_kg_per_week: -0.25,
    eta_weeks_from_weight: 12,
    eta_weeks_from_energy: 14,
    eta_date_from_weight: '2026-09-23',
    eta_date_from_energy: '2026-10-07',
    projection_extension: [
      {
        target_date: '2026-08-01',
        projected_weight_kg: 68,
      },
    ],
    ...overrides,
  }
}

export function createEnergyBalanceInsightsResponse(
  overrides: Partial<EnergyBalanceInsightsResponse> = {},
): EnergyBalanceInsightsResponse {
  return {
    meta: {
      query_start_date: '2026-07-01',
      query_end_date: '2026-07-31',
      effective_start_date: '2026-07-01',
      effective_end_date: '2026-07-31',
      effective_calendar_days: 31,
      diet_recorded_days: 1,
      diet_imputed_days: 0,
      diet_coverage_ratio: 1 / 31,
      body_record_count: 1,
      last_body_record_date: '2026-07-01',
      days_after_last_body: 30,
      avg_consumed_kcal: 2000,
      can_compute_energy: true,
      can_compare_weight: true,
      goal_type: 'cut',
    },
    weight: {
      first_body_date: '2026-07-01',
      last_body_date: '2026-07-01',
      start_weight_kg: 70,
      last_measured_weight_kg: 70,
      measured_change_kg: 0,
      projected_weight_kg: 69,
      projected_change_kg: -1,
      measured_span_days: 1,
      full_span_days: 31,
    },
    energy: {
      recorded: {
        days_included: 1,
        total_consumed_kcal: 2000,
        total_target_kcal: 2100,
        total_balance_kcal: -100,
        avg_balance_per_day: -100,
        total_maintenance_kcal: 2400,
        total_balance_vs_maintenance_kcal: -400,
        avg_balance_vs_maintenance_per_day: -400,
      },
      adjusted: {
        days_included: 31,
        total_consumed_kcal: 62000,
        total_target_kcal: 65100,
        total_balance_kcal: -3100,
        avg_balance_per_day: -100,
        total_maintenance_kcal: 74400,
        total_balance_vs_maintenance_kcal: -12400,
        avg_balance_vs_maintenance_per_day: -400,
      },
    },
    reference: {
      recorded: {
        kcal_per_kg: 7700,
        estimated_change_kg: -0.05,
        delta_kg: -0.05,
      },
      adjusted: {
        kcal_per_kg: 7700,
        estimated_change_kg: -1.61,
        delta_kg: -0.61,
      },
    },
    goal_progress: createInsightsGoalProgress(),
    tdee_calibration: {
      formula_tdee_per_day: 2400,
      actual_tdee_per_day: 2350,
      tdee_delta_per_day: -50,
      calibrated_target_kcal: 2050,
      locf_bmr_kcal: 1650,
      confidence: 'high',
      calibration_note_code: 'TDEE_ALIGNED_WITH_FORMULA',
    },
    verdict: {
      status: 'on_track',
      code: 'CUT_DEFICIT_OK',
    },
    daily: [createInsightsDaily()],
    ...overrides,
  }
}

export function createWorkoutSet(
  overrides: Partial<AnalyticsWorkoutSetDetail> = {},
): AnalyticsWorkoutSetDetail {
  return {
    set_id: 1,
    session_id: 1,
    session_start_time: '2026-07-01T10:00:00Z',
    set_order: 1,
    weight: 80,
    reps: 8,
    rpe: 8,
    display_text: '80 kg × 8',
    ...overrides,
  }
}

export function createWorkoutDashboard(
  overrides: Partial<AnalyticsWorkoutDashboardResponse> = {},
): AnalyticsWorkoutDashboardResponse {
  return {
    start_date: '2026-07-01',
    end_date: '2026-07-31',
    parts_progress: [
      {
        part_name: '胸',
        exercises: [
          {
            exercise_id: 7,
            exercise_name: '臥推',
            daily_records: [
              {
                record_date: '2026-07-01',
                max_weight: 80,
                total_volume: 1920,
                avg_weight: 80,
                total_sets: 3,
                sets: [createWorkoutSet()],
              },
            ],
          },
        ],
      },
    ],
    ...overrides,
  }
}

export function createWorkoutMetadata(
  overrides: Partial<AnalyticsWorkoutFilterMetadataResponse> = {},
): AnalyticsWorkoutFilterMetadataResponse {
  return {
    session_titles: ['Push Day'],
    exercise_parts: ['胸'],
    exercises: [{ id: 7, name: '臥推', part: '胸', exercise_type: 'weight' }],
    ...overrides,
  }
}

export function createApiResponse<T>(data: T): ApiResponse<T> {
  return { result: true, data }
}
