-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ============================================
-- TYPES / ENUMS
-- ============================================

CREATE TYPE user_role AS ENUM ('client', 'stewie', 'both');
CREATE TYPE request_status AS ENUM ('open', 'in_progress', 'completed', 'cancelled');
CREATE TYPE proposal_status AS ENUM ('pending', 'accepted', 'rejected', 'expired');
CREATE TYPE mission_status AS ENUM ('pending', 'in_progress', 'completed', 'cancelled', 'disputed');
CREATE TYPE review_type AS ENUM ('client_to_stewie', 'stewie_to_client');
CREATE TYPE notification_type AS ENUM (
  'new_proposal',
  'proposal_accepted',
  'proposal_rejected',
  'new_message',
  'mission_started',
  'mission_completed',
  'payment_received',
  'review_received'
);

-- ============================================
-- TABLES
-- ============================================

-- Users table (extends Supabase auth.users)
CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  phone TEXT,
  role user_role DEFAULT 'both',
  stripe_customer_id TEXT,
  stripe_account_id TEXT,
  stripe_account_enabled BOOLEAN DEFAULT FALSE,
  location GEOGRAPHY(POINT, 4326),
  rating_as_client NUMERIC(2,1),
  rating_as_stewie NUMERIC(2,1),
  total_missions_as_client INTEGER DEFAULT 0,
  total_missions_as_stewie INTEGER DEFAULT 0,
  onboarding_completed BOOLEAN DEFAULT FALSE,
  notifications_enabled BOOLEAN DEFAULT FALSE,
  push_subscription JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Categories table
CREATE TABLE public.categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  icon TEXT NOT NULL,
  color TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Requests table (job postings by clients)
CREATE TABLE public.requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES public.categories(id),
  photos TEXT[] DEFAULT '{}',
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  address TEXT,
  radius_km INTEGER DEFAULT 50,
  estimated_duration TEXT,
  equipment_provided BOOLEAN DEFAULT FALSE,
  status request_status DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Proposals table (offers by Stewies)
CREATE TABLE public.proposals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  stewie_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL, -- in cents
  message TEXT,
  status proposal_status DEFAULT 'pending',
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(request_id, stewie_id)
);

-- Missions table (accepted jobs)
CREATE TABLE public.missions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  request_id UUID NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  proposal_id UUID NOT NULL REFERENCES public.proposals(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  stewie_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL, -- in cents
  platform_fee INTEGER NOT NULL, -- in cents (15%)
  stewie_payout INTEGER NOT NULL, -- in cents (85%)
  status mission_status DEFAULT 'pending',
  stripe_payment_intent_id TEXT,
  payment_captured BOOLEAN DEFAULT FALSE,
  completed_by_client BOOLEAN DEFAULT FALSE,
  completed_by_stewie BOOLEAN DEFAULT FALSE,
  client_completed_at TIMESTAMPTZ,
  stewie_completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Messages table (chat between client and stewie)
CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mission_id UUID NOT NULL REFERENCES public.missions(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content TEXT,
  photos TEXT[] DEFAULT '{}',
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Reviews table
CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mission_id UUID NOT NULL REFERENCES public.missions(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reviewee_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type review_type NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(mission_id, reviewer_id)
);

-- Notifications table
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type notification_type NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ignored requests (for Stewies to hide requests)
CREATE TABLE public.ignored_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  request_id UUID NOT NULL REFERENCES public.requests(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, request_id)
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_users_location ON public.users USING GIST (location);
CREATE INDEX idx_requests_location ON public.requests USING GIST (location);
CREATE INDEX idx_requests_user_id ON public.requests(user_id);
CREATE INDEX idx_requests_category_id ON public.requests(category_id);
CREATE INDEX idx_requests_status ON public.requests(status);
CREATE INDEX idx_proposals_request_id ON public.proposals(request_id);
CREATE INDEX idx_proposals_stewie_id ON public.proposals(stewie_id);
CREATE INDEX idx_proposals_status ON public.proposals(status);
CREATE INDEX idx_missions_client_id ON public.missions(client_id);
CREATE INDEX idx_missions_stewie_id ON public.missions(stewie_id);
CREATE INDEX idx_missions_status ON public.missions(status);
CREATE INDEX idx_messages_mission_id ON public.messages(mission_id);
CREATE INDEX idx_messages_created_at ON public.messages(created_at DESC);
CREATE INDEX idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX idx_notifications_read_at ON public.notifications(read_at);

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to find requests within a radius
CREATE OR REPLACE FUNCTION find_nearby_requests(
  user_location GEOGRAPHY,
  max_distance_km INTEGER DEFAULT 50,
  excluded_user_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  title TEXT,
  description TEXT,
  category_id UUID,
  photos TEXT[],
  location GEOGRAPHY,
  address TEXT,
  radius_km INTEGER,
  estimated_duration TEXT,
  equipment_provided BOOLEAN,
  status request_status,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  distance_km DOUBLE PRECISION
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.id,
    r.user_id,
    r.title,
    r.description,
    r.category_id,
    r.photos,
    r.location,
    r.address,
    r.radius_km,
    r.estimated_duration,
    r.equipment_provided,
    r.status,
    r.created_at,
    r.updated_at,
    ST_Distance(r.location, user_location) / 1000 AS distance_km
  FROM public.requests r
  WHERE r.status = 'open'
    AND (excluded_user_id IS NULL OR r.user_id != excluded_user_id)
    AND ST_DWithin(r.location, user_location, max_distance_km * 1000)
  ORDER BY r.created_at DESC;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate and update user ratings
CREATE OR REPLACE FUNCTION update_user_rating()
RETURNS TRIGGER AS $$
DECLARE
  avg_rating NUMERIC(2,1);
BEGIN
  IF NEW.type = 'client_to_stewie' THEN
    SELECT AVG(rating)::NUMERIC(2,1) INTO avg_rating
    FROM public.reviews
    WHERE reviewee_id = NEW.reviewee_id AND type = 'client_to_stewie';

    UPDATE public.users
    SET rating_as_stewie = avg_rating
    WHERE id = NEW.reviewee_id;
  ELSE
    SELECT AVG(rating)::NUMERIC(2,1) INTO avg_rating
    FROM public.reviews
    WHERE reviewee_id = NEW.reviewee_id AND type = 'stewie_to_client';

    UPDATE public.users
    SET rating_as_client = avg_rating
    WHERE id = NEW.reviewee_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to expire old proposals
CREATE OR REPLACE FUNCTION expire_old_proposals()
RETURNS void AS $$
BEGIN
  UPDATE public.proposals
  SET status = 'expired', updated_at = NOW()
  WHERE status = 'pending' AND expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Function to handle new user creation
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- TRIGGERS
-- ============================================

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_requests_updated_at
  BEFORE UPDATE ON public.requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_proposals_updated_at
  BEFORE UPDATE ON public.proposals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_missions_updated_at
  BEFORE UPDATE ON public.missions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER on_review_created
  AFTER INSERT ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION update_user_rating();

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ignored_requests ENABLE ROW LEVEL SECURITY;

-- Users policies
CREATE POLICY "Users can view all profiles" ON public.users
  FOR SELECT USING (true);

CREATE POLICY "Users can update their own profile" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- Categories policies (public read)
CREATE POLICY "Anyone can view categories" ON public.categories
  FOR SELECT USING (true);

-- Requests policies
CREATE POLICY "Anyone can view open requests" ON public.requests
  FOR SELECT USING (status = 'open' OR user_id = auth.uid());

CREATE POLICY "Authenticated users can create requests" ON public.requests
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own requests" ON public.requests
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own requests" ON public.requests
  FOR DELETE USING (auth.uid() = user_id);

-- Proposals policies
CREATE POLICY "Request owners and proposers can view proposals" ON public.proposals
  FOR SELECT USING (
    stewie_id = auth.uid() OR
    request_id IN (SELECT id FROM public.requests WHERE user_id = auth.uid())
  );

CREATE POLICY "Authenticated users can create proposals" ON public.proposals
  FOR INSERT WITH CHECK (auth.uid() = stewie_id);

CREATE POLICY "Proposers can update their proposals" ON public.proposals
  FOR UPDATE USING (stewie_id = auth.uid());

-- Missions policies
CREATE POLICY "Mission participants can view their missions" ON public.missions
  FOR SELECT USING (client_id = auth.uid() OR stewie_id = auth.uid());

CREATE POLICY "System can create missions" ON public.missions
  FOR INSERT WITH CHECK (client_id = auth.uid());

CREATE POLICY "Participants can update missions" ON public.missions
  FOR UPDATE USING (client_id = auth.uid() OR stewie_id = auth.uid());

-- Messages policies
CREATE POLICY "Mission participants can view messages" ON public.messages
  FOR SELECT USING (
    mission_id IN (
      SELECT id FROM public.missions
      WHERE client_id = auth.uid() OR stewie_id = auth.uid()
    )
  );

CREATE POLICY "Mission participants can send messages" ON public.messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id AND
    mission_id IN (
      SELECT id FROM public.missions
      WHERE client_id = auth.uid() OR stewie_id = auth.uid()
    )
  );

CREATE POLICY "Sender can update their messages" ON public.messages
  FOR UPDATE USING (sender_id = auth.uid());

-- Reviews policies
CREATE POLICY "Anyone can view reviews" ON public.reviews
  FOR SELECT USING (true);

CREATE POLICY "Mission participants can create reviews" ON public.reviews
  FOR INSERT WITH CHECK (
    auth.uid() = reviewer_id AND
    mission_id IN (
      SELECT id FROM public.missions
      WHERE (client_id = auth.uid() OR stewie_id = auth.uid())
      AND status = 'completed'
    )
  );

-- Notifications policies
CREATE POLICY "Users can view their notifications" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can update their notifications" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid());

-- Ignored requests policies
CREATE POLICY "Users can view their ignored requests" ON public.ignored_requests
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can ignore requests" ON public.ignored_requests
  FOR INSERT WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can unignore requests" ON public.ignored_requests
  FOR DELETE USING (user_id = auth.uid());

-- ============================================
-- SEED DATA: Categories
-- ============================================

INSERT INTO public.categories (name, slug, icon, color) VALUES
  ('Jardinage', 'gardening', 'Leaf', '#22c55e'),
  ('Ménage', 'cleaning', 'Sparkles', '#3b82f6'),
  ('Déménagement', 'moving', 'Truck', '#8b5cf6'),
  ('Animaux', 'petcare', 'PawPrint', '#f97316'),
  ('Bricolage', 'handyman', 'Wrench', '#6b7280'),
  ('Beauté', 'beauty', 'Scissors', '#ec4899'),
  ('Livraison', 'delivery', 'Package', '#14b8a6'),
  ('Informatique', 'tech', 'Laptop', '#6366f1'),
  ('Cours', 'tutoring', 'BookOpen', '#eab308'),
  ('Autre', 'other', 'HelpCircle', '#9ca3af');

-- ============================================
-- REALTIME SUBSCRIPTIONS
-- ============================================

-- Enable realtime for messages
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
ALTER PUBLICATION supabase_realtime ADD TABLE public.proposals;
