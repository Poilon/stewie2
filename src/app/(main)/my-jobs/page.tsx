'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Clock,
  MapPin,
  ChevronRight,
  Package,
  CheckCircle,
  XCircle,
  MessageCircle,
} from 'lucide-react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import type { Request, Mission, User } from '@/types';

type Tab = 'requests' | 'missions';

type RequestWithCount = Request & { proposals?: { count: number }[] };
type MissionWithRelations = Mission & { request?: Request; client?: User; stewie?: User };

export default function MyJobsPage() {
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState<Tab>('requests');
  const [myRequests, setMyRequests] = useState<RequestWithCount[]>([]);
  const [myMissions, setMyMissions] = useState<MissionWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: userData } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();

      setCurrentUser(userData);

      // Fetch my requests (as client)
      const { data: requestsData } = await supabase
        .from('requests')
        .select(`
          *,
          category:categories(*),
          proposals(count)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (requestsData) {
        setMyRequests(requestsData);
      }

      // Fetch my missions (both as client and stewie)
      const { data: missionsData } = await supabase
        .from('missions')
        .select(`
          *,
          request:requests(*),
          client:users!missions_client_id_fkey(*),
          stewie:users!missions_stewie_id_fkey(*)
        `)
        .or(`client_id.eq.${user.id},stewie_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

      if (missionsData) {
        setMyMissions(missionsData);
      }

      setLoading(false);
    };

    fetchData();
  }, [supabase]);

  return (
    <div className="p-4">
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as Tab)}>
        <TabsList className="grid w-full grid-cols-2 mb-4">
          <TabsTrigger value="requests">My Requests</TabsTrigger>
          <TabsTrigger value="missions">Missions</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="space-y-4">
          {loading ? (
            <LoadingCards />
          ) : myRequests.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No requests yet"
              description="Post your first request to get help from Stewies nearby"
              actionLabel="Post a Request"
              actionHref="/new-request"
            />
          ) : (
            myRequests.map((request) => (
              <RequestCard key={request.id} request={request} />
            ))
          )}
        </TabsContent>

        <TabsContent value="missions" className="space-y-4">
          {loading ? (
            <LoadingCards />
          ) : myMissions.length === 0 ? (
            <EmptyState
              icon={CheckCircle}
              title="No missions yet"
              description="Accept a proposal or get your proposal accepted to start a mission"
            />
          ) : (
            myMissions.map((mission) => (
              <MissionCard key={mission.id} mission={mission} currentUserId={currentUser?.id} />
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function RequestCard({ request }: { request: Request & { proposals?: { count: number }[] } }) {
  const proposalCount = request.proposals?.[0]?.count || 0;

  const statusConfig = {
    open: { color: 'bg-green-100 text-green-700', label: 'Open' },
    in_progress: { color: 'bg-blue-100 text-blue-700', label: 'In Progress' },
    completed: { color: 'bg-gray-100 text-gray-700', label: 'Completed' },
    cancelled: { color: 'bg-red-100 text-red-700', label: 'Cancelled' },
  };

  const status = statusConfig[request.status];

  return (
    <Link href={`/request/${request.id}`}>
      <Card className="p-4 hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between mb-2">
          <Badge className={status.color}>{status.label}</Badge>
          <span className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(request.created_at), { addSuffix: true })}
          </span>
        </div>

        <h3 className="font-semibold text-lg mb-2">{request.title}</h3>

        <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
          {request.description}
        </p>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="w-4 h-4" />
            {request.radius_km} km radius
          </div>

          {proposalCount > 0 && (
            <Badge variant="secondary">
              {proposalCount} proposal{proposalCount > 1 ? 's' : ''}
            </Badge>
          )}
        </div>

        <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
      </Card>
    </Link>
  );
}

function MissionCard({
  mission,
  currentUserId,
}: {
  mission: Mission & { request?: Request; client?: User; stewie?: User };
  currentUserId?: string;
}) {
  const isClient = mission.client_id === currentUserId;
  const otherUser = isClient ? mission.stewie : mission.client;

  const statusConfig = {
    pending: { color: 'bg-yellow-100 text-yellow-700', label: 'Pending Payment' },
    in_progress: { color: 'bg-blue-100 text-blue-700', label: 'In Progress' },
    completed: { color: 'bg-green-100 text-green-700', label: 'Completed' },
    cancelled: { color: 'bg-red-100 text-red-700', label: 'Cancelled' },
    disputed: { color: 'bg-orange-100 text-orange-700', label: 'Disputed' },
  };

  const status = statusConfig[mission.status];

  return (
    <Link href={`/mission/${mission.id}`}>
      <Card className="p-4 hover:shadow-md transition-shadow">
        <div className="flex items-start justify-between mb-3">
          <Badge className={status.color}>{status.label}</Badge>
          <span className="text-lg font-bold text-success">
            €{(mission.amount / 100).toFixed(2)}
          </span>
        </div>

        <h3 className="font-semibold mb-3">{mission.request?.title || 'Mission'}</h3>

        <div className="flex items-center gap-3 mb-3">
          <Avatar className="w-10 h-10">
            <AvatarImage src={otherUser?.avatar_url || undefined} />
            <AvatarFallback>{otherUser?.full_name?.charAt(0) || 'U'}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium text-sm">{otherUser?.full_name || 'User'}</p>
            <p className="text-xs text-muted-foreground">
              {isClient ? 'Stewie' : 'Client'}
            </p>
          </div>
        </div>

        {/* Completion status */}
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-1">
            {mission.completed_by_client ? (
              <CheckCircle className="w-4 h-4 text-green-500" />
            ) : (
              <Clock className="w-4 h-4 text-muted-foreground" />
            )}
            <span className={mission.completed_by_client ? 'text-green-600' : 'text-muted-foreground'}>
              Client
            </span>
          </div>
          <div className="flex items-center gap-1">
            {mission.completed_by_stewie ? (
              <CheckCircle className="w-4 h-4 text-green-500" />
            ) : (
              <Clock className="w-4 h-4 text-muted-foreground" />
            )}
            <span className={mission.completed_by_stewie ? 'text-green-600' : 'text-muted-foreground'}>
              Stewie
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}

function LoadingCards() {
  return (
    <>
      {[1, 2, 3].map((i) => (
        <Card key={i} className="p-4 animate-pulse">
          <div className="h-4 bg-muted rounded w-20 mb-3" />
          <div className="h-6 bg-muted rounded w-3/4 mb-2" />
          <div className="h-4 bg-muted rounded w-full mb-4" />
          <div className="h-4 bg-muted rounded w-1/2" />
        </Card>
      ))}
    </>
  );
}

function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
}: {
  icon: React.ElementType;
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
}) {
  return (
    <div className="text-center py-12">
      <Icon className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
      <h3 className="font-semibold text-lg mb-2">{title}</h3>
      <p className="text-muted-foreground text-sm mb-4">{description}</p>
      {actionLabel && actionHref && (
        <Link href={actionHref}>
          <Button>{actionLabel}</Button>
        </Link>
      )}
    </div>
  );
}
