export * from './database';

// Platform constants
export const PLATFORM_FEE_PERCENTAGE = 0.15; // 15%
export const DEFAULT_RADIUS_KM = 50;
export const RADIUS_OPTIONS = [10, 20, 30, 40, 50] as const;
export const PROPOSAL_EXPIRY_HOURS = 24;

// Category icons mapping
export const CATEGORY_ICONS: Record<string, string> = {
  gardening: 'Leaf',
  cleaning: 'Sparkles',
  moving: 'Truck',
  petcare: 'PawPrint',
  handyman: 'Wrench',
  beauty: 'Scissors',
  delivery: 'Package',
  tech: 'Laptop',
  tutoring: 'BookOpen',
  other: 'HelpCircle',
};

// Default categories
export const DEFAULT_CATEGORIES = [
  { name: 'Jardinage', slug: 'gardening', icon: 'Leaf', color: '#22c55e' },
  { name: 'Ménage', slug: 'cleaning', icon: 'Sparkles', color: '#3b82f6' },
  { name: 'Déménagement', slug: 'moving', icon: 'Truck', color: '#8b5cf6' },
  { name: 'Animaux', slug: 'petcare', icon: 'PawPrint', color: '#f97316' },
  { name: 'Bricolage', slug: 'handyman', icon: 'Wrench', color: '#6b7280' },
  { name: 'Beauté', slug: 'beauty', icon: 'Scissors', color: '#ec4899' },
  { name: 'Livraison', slug: 'delivery', icon: 'Package', color: '#14b8a6' },
  { name: 'Informatique', slug: 'tech', icon: 'Laptop', color: '#6366f1' },
  { name: 'Cours', slug: 'tutoring', icon: 'BookOpen', color: '#eab308' },
  { name: 'Autre', slug: 'other', icon: 'HelpCircle', color: '#9ca3af' },
];
