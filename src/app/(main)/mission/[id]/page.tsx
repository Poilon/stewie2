'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  ArrowLeft,
  Send,
  Image as ImageIcon,
  CheckCircle,
  Star,
  Phone,
  MapPin,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow, format } from 'date-fns';
import type { Mission, Message, User, Request } from '@/types';

export default function MissionPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const missionId = params.id as string;
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [mission, setMission] = useState<Mission | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [completionDialogOpen, setCompletionDialogOpen] = useState(false);
  const [completing, setCompleting] = useState(false);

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
      const { data: missionData, error } = await supabase
        .from('missions')
        .select(`
          *,
          request:requests(*),
          client:users!missions_client_id_fkey(*),
          stewie:users!missions_stewie_id_fkey(*)
        `)
        .eq('id', missionId)
        .single();

      if (error || !missionData) {
        toast.error('Mission not found');
        router.push('/my-jobs');
        return;
      }

      // Verify user is part of this mission
      if (missionData.client_id !== user.id && missionData.stewie_id !== user.id) {
        toast.error('Access denied');
        router.push('/my-jobs');
        return;
      }

      setMission(missionData);

      // Fetch messages
      const { data: messagesData } = await supabase
        .from('messages')
        .select(`*, sender:users(*)`)
        .eq('mission_id', missionId)
        .order('created_at', { ascending: true });

      if (messagesData) {
        setMessages(messagesData);
      }

      setLoading(false);
    };

    fetchData();

    // Subscribe to new messages
    const channel = supabase
      .channel(`mission-${missionId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `mission_id=eq.${missionId}`,
        },
        async (payload) => {
          // Fetch the full message with sender info
          const { data } = await supabase
            .from('messages')
            .select(`*, sender:users(*)`)
            .eq('id', payload.new.id)
            .single();

          if (data) {
            setMessages((prev) => [...prev, data]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [missionId, supabase, router]);

  useEffect(() => {
    // Scroll to bottom when new messages arrive
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !currentUser) return;

    setSendingMessage(true);

    const { error } = await supabase.from('messages').insert({
      mission_id: missionId,
      sender_id: currentUser.id,
      content: newMessage.trim(),
    });

    if (error) {
      toast.error('Failed to send message');
      console.error(error);
    } else {
      setNewMessage('');
    }

    setSendingMessage(false);
  };

  const handleMarkComplete = async () => {
    if (!currentUser || !mission) return;

    setCompleting(true);

    const isClient = currentUser.id === mission.client_id;
    const updateField = isClient ? 'completed_by_client' : 'completed_by_stewie';
    const completedAtField = isClient ? 'client_completed_at' : 'stewie_completed_at';

    const { error } = await supabase
      .from('missions')
      .update({
        [updateField]: true,
        [completedAtField]: new Date().toISOString(),
      })
      .eq('id', missionId);

    if (error) {
      toast.error('Failed to mark as complete');
      console.error(error);
      setCompleting(false);
      return;
    }

    // Check if both parties have completed
    const bothCompleted =
      (isClient && mission.completed_by_stewie) ||
      (!isClient && mission.completed_by_client);

    if (bothCompleted) {
      // Update mission status to completed and trigger payment capture
      await supabase
        .from('missions')
        .update({ status: 'completed' })
        .eq('id', missionId);

      // Trigger payment capture via API
      await fetch('/api/stripe/capture-payment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ missionId }),
      });

      toast.success('Mission completed! Payment has been released.');
      router.push(`/review/${missionId}`);
    } else {
      toast.success('Marked as complete. Waiting for the other party.');
      // Refresh mission data
      const { data } = await supabase
        .from('missions')
        .select(`
          *,
          request:requests(*),
          client:users!missions_client_id_fkey(*),
          stewie:users!missions_stewie_id_fkey(*)
        `)
        .eq('id', missionId)
        .single();

      if (data) setMission(data);
    }

    setCompletionDialogOpen(false);
    setCompleting(false);
  };

  if (loading || !mission || !currentUser) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const isClient = currentUser.id === mission.client_id;
  const otherUser = isClient ? mission.stewie : mission.client;
  const hasCompleted = isClient ? mission.completed_by_client : mission.completed_by_stewie;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-background border-b border-border">
        <div className="flex items-center px-4 h-14">
          <button
            onClick={() => router.back()}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 ml-3">
            <h1 className="font-semibold line-clamp-1">{mission.request?.title}</h1>
            <p className="text-xs text-muted-foreground">with {otherUser?.full_name}</p>
          </div>
          <Badge
            className={
              mission.status === 'in_progress'
                ? 'bg-blue-100 text-blue-700'
                : mission.status === 'completed'
                ? 'bg-green-100 text-green-700'
                : 'bg-gray-100 text-gray-700'
            }
          >
            {mission.status.replace('_', ' ')}
          </Badge>
        </div>
      </div>

      {/* Mission Info Card */}
      <div className="p-4 border-b border-border">
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarImage src={otherUser?.avatar_url || undefined} />
                <AvatarFallback>{otherUser?.full_name?.charAt(0)}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium">{otherUser?.full_name}</p>
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                  {isClient
                    ? otherUser?.rating_as_stewie?.toFixed(1) || 'New'
                    : otherUser?.rating_as_client?.toFixed(1) || 'New'}
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-success">
                €{(mission.amount / 100).toFixed(2)}
              </p>
              {!isClient && (
                <p className="text-xs text-muted-foreground">
                  You earn: €{(mission.stewie_payout / 100).toFixed(2)}
                </p>
              )}
            </div>
          </div>

          {/* Completion status */}
          <div className="flex items-center gap-4 text-sm mb-3">
            <div className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  mission.completed_by_client
                    ? 'bg-green-100 text-green-600'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                <CheckCircle className="w-4 h-4" />
              </div>
              <span>Client confirmed</span>
            </div>
            <div className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center ${
                  mission.completed_by_stewie
                    ? 'bg-green-100 text-green-600'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                <CheckCircle className="w-4 h-4" />
              </div>
              <span>Stewie confirmed</span>
            </div>
          </div>

          {!hasCompleted && mission.status === 'in_progress' && (
            <Button
              onClick={() => setCompletionDialogOpen(true)}
              className="w-full"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Mark as Completed
            </Button>
          )}
        </Card>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {messages.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No messages yet. Start the conversation!
            </p>
          ) : (
            messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                isOwn={message.sender_id === currentUser.id}
              />
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Message Input */}
      <div className="p-4 border-t border-border bg-background safe-bottom">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="flex-shrink-0">
            <ImageIcon className="w-5 h-5" />
          </Button>
          <Input
            placeholder="Type a message..."
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSendMessage()}
            className="flex-1"
          />
          <Button
            onClick={handleSendMessage}
            disabled={!newMessage.trim() || sendingMessage}
            size="icon"
          >
            <Send className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Completion Dialog */}
      <Dialog open={completionDialogOpen} onOpenChange={setCompletionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Completion</DialogTitle>
            <DialogDescription>
              {isClient
                ? 'Are you sure the job has been completed to your satisfaction?'
                : 'Are you sure you have completed this job?'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2">
            <Button variant="outline" onClick={() => setCompletionDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleMarkComplete} disabled={completing}>
              {completing ? 'Confirming...' : 'Yes, Confirm'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MessageBubble({
  message,
  isOwn,
}: {
  message: Message & { sender?: User };
  isOwn: boolean;
}) {
  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-2 ${
          isOwn
            ? 'bg-primary text-primary-foreground rounded-br-sm'
            : 'bg-muted rounded-bl-sm'
        }`}
      >
        <p className="text-sm">{message.content}</p>
        <p
          className={`text-xs mt-1 ${
            isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground'
          }`}
        >
          {format(new Date(message.created_at), 'HH:mm')}
        </p>
      </div>
    </div>
  );
}
