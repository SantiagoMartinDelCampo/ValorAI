// ─── Tipos globales de ValorAI ────────────────────────────────────────────────

export type UserRole = 'agent' | 'admin';
export type UserPlan = 'trial' | 'starter' | 'pro' | 'agencia';
export type PropertyType = 'casa' | 'depto' | 'local' | 'terreno' | 'oficina';
export type PropertyCondition = 'nuevo' | 'excelente' | 'bueno' | 'regular' | 'malo';
export type MarketTrend = 'alza' | 'estable' | 'baja';
export type LeadStatus = 'nuevo' | 'contactado' | 'visita' | 'oferta' | 'cerrado' | 'perdido';
export type ValuationStatus = 'draft' | 'complete' | 'shared';
export type OperationType = 'venta' | 'renta';

export interface User {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: UserRole;
  plan: UserPlan;
  phone: string | null;
  company: string | null;
  city: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  stripe_subscription_status: string | null;
  valuations_used: number;
  descriptions_used: number;
  usage_reset_at: string | null;
  created_at: string;
}

export interface PredictiveMonth {
  low: number;
  mid: number;
  high: number;
  change_pct: number;
  trend: MarketTrend;
}

export interface PredictiveData {
  generated_at: string;
  base_price: number;
  confidence: number;
  months_6: PredictiveMonth;
  months_12: PredictiveMonth;
  years_2: PredictiveMonth;
  years_3: PredictiveMonth;
  years_5: PredictiveMonth | null;
  risk_factors: string[];
  catalysts: string[];
  recommendation: string;
  rationale: string;
}

export interface PhotoAnalysis {
  analyzed_at: string;
  base_price: number;
  photos_analyzed: number;
  condition_assessed: PropertyCondition;
  condition_matches_reported: boolean;
  adjustment_pct: number;
  price_adjusted: number;
  confidence: number;
  observations: string[];
  concerns: string[];
  rationale: string;
}

export interface Valuation {
  id: string;
  user_id: string;
  title: string | null;            // nombre personalizado opcional
  address: string;
  city: string;
  state: string;
  property_type: PropertyType;
  sqm_total: number;
  sqm_built: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  parking: number;
  age_years: number | null;
  condition: PropertyCondition;
  amenities: string[];
  operation_type: OperationType;   // 'venta' | 'renta'
  price_estimate: number | null;   // venta: precio MXN | renta: mensual MXN
  price_low: number | null;
  price_high: number | null;
  price_per_sqm: number | null;    // venta: MXN/m² | renta: MXN/m²/mes
  annual_yield_pct: number | null; // solo renta: rendimiento bruto anual %
  confidence: number | null;
  market_trend: MarketTrend;
  status: ValuationStatus;
  notes: string | null;
  ai_description: string | null;
  photos: string[];                // URLs públicas de Supabase Storage
  predictive_data: PredictiveData | null;
  photo_analysis: PhotoAnalysis | null;
  price_manually_edited?: boolean; // el agente ajustó el precio a mano
  created_at: string;
  updated_at: string;
}

export interface Comparable {
  id: string;
  valuation_id: string;
  user_id: string;
  address: string;
  source: string | null;
  url: string | null;
  price: number;       // venta total o renta mensual según operation_type
  sqm: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  notes: string | null;
  created_at: string;
}

export interface Lead {
  id: string;
  user_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: string;
  status: LeadStatus;
  budget_min: number | null;
  budget_max: number | null;
  property_type: PropertyType | null;
  notes: string | null;
  score: number;
  created_at: string;
  updated_at: string;
}

export interface MatchResult {
  lead_id: string;
  lead_name: string;
  lead_status: string;
  lead_phone: string | null;
  lead_email: string | null;
  lead_budget_min: number | null;
  lead_budget_max: number | null;
  lead_property_type: string | null;
  valuation_id: string;
  valuation_address: string;
  valuation_city: string;
  valuation_property_type: string;
  valuation_operation_type: string;
  valuation_price: number;
  valuation_confidence: number | null;
  compatibility_score: number;
  match_reasons: string[];
}

// ─── API Response types ───────────────────────────────────────────────────────

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiError {
  ok: false;
  error: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

// ─── Formularios ──────────────────────────────────────────────────────────────

export interface SignupFormData {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface LoginFormData {
  email: string;
  password: string;
}

export interface ValuationFormData {
  address: string;
  city: string;
  state: string;
  operation_type: OperationType;
  property_type: PropertyType;
  sqm_total: number;
  sqm_built?: number;
  bedrooms?: number;
  bathrooms?: number;
  parking: number;
  age_years?: number;
  condition: PropertyCondition;
  amenities: string[];
  notes?: string;
}
