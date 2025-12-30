'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Star } from 'lucide-react';
import { toast } from 'sonner';
import type { Mission, User } from '@/types';

export default function ReviewPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const missionId = params.id as string;

  const [mission, setMission] = useState<Mission | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }

      const { data: userData } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();
      setCurrentUser(userData);

      // Fetch mission
      const { data: missionData } = await supabase
        .from('missions')
        .select(`
          *,
          client:users!missions_client_id_fkey(*),
          stewie:users!missions_stewie_id_fkey(*)
        `)
        .eq('id', missionId)
        .single();

      if (!missionData) {
        toast.error('Mission not found');
        router.push('/my-jobs');
        return;
      }

      // Check if already reviewed
      const { data: existingReview } = await supabase
        .from('reviews')
        .select('id')
        .eq('mission_id', missionId)
        .eq('reviewer_id', user.id)
        .single();

      if (existingReview) {
        toast.info('You have already reviewed this mission');
        router.push('/my-jobs');
        return;
      }

      setMission(missionData);
      setLoading(false);
    };

    fetchData();
  }, [missionId, supabase, router]);

  const handleSubmit = async () => {
    if (rating === 0) {
      toast.error('Please select a rating');
      return;
    }

    if (!currentUser || !mission) return;

    setSubmitting(true);

    const isClient = currentUser.id === mission.client_id;
    const revieweeId = isClient ? mission.stewie_id : mission.client_id;
    const reviewType = isClient ? 'client_to_stewie' : 'stewie_to_client';

    const { error } = await supabase.from('reviews').insert({
      mission_id: missionId,
      reviewer_id: currentUser.id,
      reviewee_id: revieweeId,
      type: reviewType,
      rating,
      comment: comment.trim() || null,
    });

    if (error) {
      toast.error('Failed to submit review');
      console.error(error);
      setSubmitting(false);
      return;
    }

    toast.success('Review submitted!');
    router.push('/my-jobs');
  };

  const handleSkip = () => {
    router.push('/my-jobs');
  };

  if (loading || !mission || !currentUser) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const isClient = currentUser.id === mission.client_id;
  const reviewee = isClient ? mission.stewie : mission.client;

  return (
    <div className="min-h-screen bg-background flex flex-col p-6 safe-top safe-bottom">
      <div className="flex-1 flex flex-col items-center justify-center max-w-md mx-auto">
        {/* Header */}
        <h1 className="text-2xl font-bold text-center mb-2">
          {isClient ? 'How was your Stewie?' : 'How was your client?'}
        </h1>
        <p className="text-muted-foreground text-center mb-8">
          Your feedback helps the community
        </p>

        {/* Reviewee */}
        <Avatar className="w-20 h-20 mb-4">
          <AvatarImage src={reviewee?.avatar_url || undefined} />
          <AvatarFallback className="text-2xl">
            {reviewee?.full_name?.charAt(0) || 'U'}
          </AvatarFallback>
        </Avatar>
        <p className="font-semibold text-lg mb-8">{reviewee?.full_name || 'User'}</p>

        {/* Star Rating */}
        <div className="flex gap-2 mb-8">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              onClick={() => setRating(star)}
              onMouseEnter={() => setHoveredRating(star)}
              onMouseLeave={() => setHoveredRating(0)}
              className="p-1 transition-transform hover:scale-110"
            >
              <Star
                className={`w-10 h-10 ${
                  star <= (hoveredRating || rating)
                    ? 'fill-yellow-400 text-yellow-400'
                    : 'text-muted-foreground'
                }`}
              />
            </button>
          ))}
        </div>

        {/* Rating Label */}
        <p className="text-sm text-muted-foreground mb-6">
          {rating === 1 && 'Poor'}
          {rating === 2 && 'Fair'}
          {rating === 3 && 'Good'}
          {rating === 4 && 'Great'}
          {rating === 5 && 'Excellent!'}
        </p>

        {/* Comment */}
        <Textarea
          placeholder={
            isClient
              ? 'How was the quality of work? Was the Stewie professional and on time?'
              : 'How was your experience? Was the client helpful and respectful?'
          }
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="w-full min-h-32 mb-6"
        />

        {/* Actions */}
        <div className="w-full space-y-3">
          <Button
            onClick={handleSubmit}
            className="w-full h-14 rounded-2xl"
            disabled={submitting || rating === 0}
          >
            {submitting ? 'Submitting...' : 'Submit Review'}
          </Button>
          <Button
            variant="ghost"
            onClick={handleSkip}
            className="w-full text-muted-foreground"
          >
            Skip for now
          </Button>
        </div>
      </div>
    </div>
  );
}
