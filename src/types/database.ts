export type UserRole = 'client' | 'stewie' | 'both';

export type RequestStatus = 'open' | 'in_progress' | 'completed' | 'cancelled';

export type ProposalStatus = 'pending' | 'accepted' | 'rejected' | 'expired';

export type MissionStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled' | 'disputed';

export type ReviewType = 'client_to_stewie' | 'stewie_to_client';

export type NotificationType =
  | 'new_proposal'
  | 'proposal_accepted'
  | 'proposal_rejected'
  | 'new_message'
  | 'mission_started'
  | 'mission_completed'
  | 'payment_received'
  | 'review_received';

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  role: UserRole;
  stripe_customer_id: string | null;
  stripe_account_id: string | null;
  stripe_account_enabled: boolean;
  location: { lat: number; lng: number } | null;
  rating_as_client: number | null;
  rating_as_stewie: number | null;
  total_missions_as_client: number;
  total_missions_as_stewie: number;
  onboarding_completed: boolean;
  notifications_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  created_at: string;
}

export interface Request {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category_id: string;
  photos: string[];
  location: { lat: number; lng: number };
  address: string | null;
  radius_km: number;
  estimated_duration: string | null;
  equipment_provided: boolean;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
  // Relations
  user?: User;
  category?: Category;
  proposals?: Proposal[];
}

export interface Proposal {
  id: string;
  request_id: string;
  stewie_id: string;
  amount: number;
  message: string | null;
  status: ProposalStatus;
  expires_at: string;
  created_at: string;
  updated_at: string;
  // Relations
  request?: Request;
  stewie?: User;
}

export interface Mission {
  id: string;
  request_id: string;
  proposal_id: string;
  client_id: string;
  stewie_id: string;
  amount: number;
  platform_fee: number;
  stewie_payout: number;
  status: MissionStatus;
  stripe_payment_intent_id: string | null;
  payment_captured: boolean;
  completed_by_client: boolean;
  completed_by_stewie: boolean;
  client_completed_at: string | null;
  stewie_completed_at: string | null;
  created_at: string;
  updated_at: string;
  // Relations
  request?: Request;
  proposal?: Proposal;
  client?: User;
  stewie?: User;
  messages?: Message[];
  reviews?: Review[];
}

export interface Message {
  id: string;
  mission_id: string;
  sender_id: string;
  content: string | null;
  photos: string[];
  read_at: string | null;
  created_at: string;
  // Relations
  sender?: User;
}

export interface Review {
  id: string;
  mission_id: string;
  reviewer_id: string;
  reviewee_id: string;
  type: ReviewType;
  rating: number;
  comment: string | null;
  created_at: string;
  // Relations
  reviewer?: User;
  reviewee?: User;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  body: string;
  data: Record<string, unknown> | null;
  read_at: string | null;
  created_at: string;
}

// API Response types
export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}

// Geolocation types
export interface Coordinates {
  lat: number;
  lng: number;
}

export interface LocationWithDistance extends Request {
  distance_km: number;
}
