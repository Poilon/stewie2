'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  ArrowLeft,
  MapPin,
  Clock,
  Wrench,
  Star,
  MessageCircle,
  Send,
  Euro,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';
import type { Request, User, Proposal } from '@/types';
import { PLATFORM_FEE_PERCENTAGE, PROPOSAL_EXPIRY_HOURS } from '@/types';

export default function RequestDetailPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const requestId = params.id as string;

  const [request, setRequest] = useState<Request | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [proposalAmount, setProposalAmount] = useState('');
  const [proposalMessage, setProposalMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: userData } = await supabase
          .from('users')
          .select('*')
          .eq('id', user.id)
          .single();
        setCurrentUser(userData);
      }

      // Fetch request with user and category
      const { data: requestData, error } = await supabase
        .from('requests')
        .select(`
          *,
          user:users(*),
          category:categories(*)
        `)
        .eq('id', requestId)
        .single();

      if (error || !requestData) {
        toast.error('Request not found');
        router.push('/feed');
        return;
      }

      setRequest(requestData);

      // Fetch proposals for this request
      const { data: proposalsData } = await supabase
        .from('proposals')
        .select(`
          *,
          stewie:users(*)
        `)
        .eq('request_id', requestId)
        .order('created_at', { ascending: false });

      if (proposalsData) {
        setProposals(proposalsData);
      }

      setLoading(false);
    };

    fetchData();
  }, [requestId, supabase, router]);

  const handleSubmitProposal = async () => {
    if (!currentUser) {
      toast.error('Please sign in to make a proposal');
      return;
    }

    const amount = parseFloat(proposalAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    setSubmitting(true);

    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + PROPOSAL_EXPIRY_HOURS);

    const { error } = await supabase.from('proposals').insert({
      request_id: requestId,
      stewie_id: currentUser.id,
      amount: Math.round(amount * 100), // Store in cents
      message: proposalMessage || null,
      expires_at: expiresAt.toISOString(),
    });

    if (error) {
      if (error.code === '23505') {
        toast.error('You have already made a proposal for this request');
      } else {
        toast.error('Failed to submit proposal');
        console.error(error);
      }
      setSubmitting(false);
      return;
    }

    toast.success('Proposal submitted!');
    setDialogOpen(false);
    setProposalAmount('');
    setProposalMessage('');

    // Refresh proposals
    const { data: proposalsData } = await supabase
      .from('proposals')
      .select(`*, stewie:users(*)`)
      .eq('request_id', requestId)
      .order('created_at', { ascending: false });

    if (proposalsData) {
      setProposals(proposalsData);
    }

    setSubmitting(false);
  };

  const isOwner = currentUser?.id === request?.user_id;
  const hasProposed = proposals.some((p) => p.stewie_id === currentUser?.id);
  const stewieEarnings = proposalAmount
    ? (parseFloat(proposalAmount) * (1 - PLATFORM_FEE_PERCENTAGE)).toFixed(2)
    : '0.00';

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!request) return null;

  return (
    <div className="min-h-screen bg-background pb-24">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-background/80 backdrop-blur-lg border-b border-border">
        <div className="flex items-center px-4 h-14">
          <button
            onClick={() => router.back()}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-semibold ml-2">Request Details</h1>
        </div>
      </div>

      {/* Photos */}
      {request.photos && request.photos.length > 0 && (
        <div className="h-56 bg-muted overflow-hidden">
          <img
            src={request.photos[0]}
            alt={request.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {/* Content */}
      <div className="p-4 space-y-6">
        {/* Category & Status */}
        <div className="flex items-center gap-2">
          <Badge variant="secondary">{request.category?.name}</Badge>
          <Badge variant="outline" className="capitalize">{request.status}</Badge>
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold">{request.title}</h2>

        {/* Meta */}
        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <MapPin className="w-4 h-4" />
            Within {request.radius_km} km
          </div>
          {request.estimated_duration && (
            <div className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {request.estimated_duration}
            </div>
          )}
          {request.equipment_provided && (
            <div className="flex items-center gap-1">
              <Wrench className="w-4 h-4" />
              Equipment provided
            </div>
          )}
        </div>

        {/* Description */}
        <div>
          <h3 className="font-semibold mb-2">Description</h3>
          <p className="text-muted-foreground leading-relaxed">{request.description}</p>
        </div>

        {/* Requester Info */}
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Avatar className="w-12 h-12">
              <AvatarImage src={request.user?.avatar_url || undefined} />
              <AvatarFallback>{request.user?.full_name?.charAt(0) || 'U'}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <p className="font-medium">{request.user?.full_name || 'User'}</p>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                {request.user?.rating_as_client?.toFixed(1) || 'New'}
                <span className="mx-1">•</span>
                {request.user?.total_missions_as_client || 0} jobs posted
              </div>
            </div>
            <Button variant="outline" size="sm">
              <MessageCircle className="w-4 h-4" />
            </Button>
          </div>
        </Card>

        {/* Proposals Section (for request owner) */}
        {isOwner && proposals.length > 0 && (
          <div>
            <h3 className="font-semibold mb-3">
              Proposals ({proposals.length})
            </h3>
            <div className="space-y-3">
              {proposals.map((proposal) => (
                <ProposalCard
                  key={proposal.id}
                  proposal={proposal}
                  onAccept={async () => {
                    // Handle accept proposal
                    router.push(`/accept-proposal/${proposal.id}`);
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Posted time */}
        <p className="text-sm text-muted-foreground">
          Posted {formatDistanceToNow(new Date(request.created_at), { addSuffix: true })}
        </p>
      </div>

      {/* Bottom Action Bar (for Stewies) */}
      {!isOwner && request.status === 'open' && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t border-border safe-bottom">
          {hasProposed ? (
            <Button className="w-full h-14 rounded-2xl" disabled>
              Proposal Submitted
            </Button>
          ) : (
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button className="w-full h-14 rounded-2xl">
                  Make a Proposal
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Make a Proposal</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>Your Price (EUR)</Label>
                    <div className="relative">
                      <Euro className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                      <Input
                        type="number"
                        placeholder="0.00"
                        value={proposalAmount}
                        onChange={(e) => setProposalAmount(e.target.value)}
                        className="pl-10 h-12"
                        min="1"
                        step="0.01"
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      You&apos;ll earn: €{stewieEarnings} (after 15% platform fee)
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label>Message (optional)</Label>
                    <Textarea
                      placeholder="Introduce yourself and explain why you're a good fit..."
                      value={proposalMessage}
                      onChange={(e) => setProposalMessage(e.target.value)}
                      className="min-h-24"
                    />
                  </div>

                  <Button
                    onClick={handleSubmitProposal}
                    className="w-full h-12"
                    disabled={submitting || !proposalAmount}
                  >
                    {submitting ? 'Submitting...' : 'Submit Proposal'}
                    <Send className="w-4 h-4 ml-2" />
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      )}
    </div>
  );
}

function ProposalCard({
  proposal,
  onAccept,
}: {
  proposal: Proposal & { stewie?: User };
  onAccept: () => void;
}) {
  const expiresIn = new Date(proposal.expires_at).getTime() - Date.now();
  const hoursLeft = Math.max(0, Math.floor(expiresIn / 3600000));

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <Avatar>
            <AvatarImage src={proposal.stewie?.avatar_url || undefined} />
            <AvatarFallback>{proposal.stewie?.full_name?.charAt(0) || 'S'}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">{proposal.stewie?.full_name || 'Stewie'}</p>
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
              {proposal.stewie?.rating_as_stewie?.toFixed(1) || 'New'}
            </div>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xl font-bold text-success">
            €{(proposal.amount / 100).toFixed(2)}
          </p>
          <p className="text-xs text-muted-foreground">
            Expires in {hoursLeft}h
          </p>
        </div>
      </div>

      {proposal.message && (
        <p className="text-sm text-muted-foreground mb-3">{proposal.message}</p>
      )}

      <div className="flex gap-2">
        <Button variant="outline" className="flex-1">
          Message
        </Button>
        <Button className="flex-1" onClick={onAccept}>
          Accept
        </Button>
      </div>
    </Card>
  );
}
