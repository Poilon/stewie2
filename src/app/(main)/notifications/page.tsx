'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  Bell,
  MessageCircle,
  DollarSign,
  CheckCircle,
  Star,
  Briefcase,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { Notification } from '@/types';

const iconMap: Record<string, React.ElementType> = {
  new_proposal: Briefcase,
  proposal_accepted: CheckCircle,
  proposal_rejected: Bell,
  new_message: MessageCircle,
  mission_started: Briefcase,
  mission_completed: CheckCircle,
  payment_received: DollarSign,
  review_received: Star,
};

const colorMap: Record<string, string> = {
  new_proposal: 'bg-blue-100 text-blue-600',
  proposal_accepted: 'bg-green-100 text-green-600',
  proposal_rejected: 'bg-red-100 text-red-600',
  new_message: 'bg-purple-100 text-purple-600',
  mission_started: 'bg-blue-100 text-blue-600',
  mission_completed: 'bg-green-100 text-green-600',
  payment_received: 'bg-green-100 text-green-600',
  review_received: 'bg-yellow-100 text-yellow-600',
};

export default function NotificationsPage() {
  const router = useRouter();
  const supabase = createClient();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchNotifications = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }

      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (data) {
        setNotifications(data);
      }

      setLoading(false);

      // Mark all as read
      await supabase
        .from('notifications')
        .update({ read_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .is('read_at', null);
    };

    fetchNotifications();

    // Subscribe to new notifications
    const channel = supabase
      .channel('notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
        },
        (payload) => {
          setNotifications((prev) => [payload.new as Notification, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, router]);

  const handleNotificationClick = (notification: Notification) => {
    const data = notification.data as Record<string, string> | null;

    if (data?.mission_id) {
      router.push(`/mission/${data.mission_id}`);
    } else if (data?.request_id) {
      router.push(`/request/${data.request_id}`);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-background border-b border-border">
        <div className="flex items-center px-4 h-14">
          <button
            onClick={() => router.back()}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-semibold ml-2">Notifications</h1>
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        {loading ? (
          // Loading skeletons
          Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="p-4 animate-pulse">
              <div className="flex gap-3">
                <div className="w-10 h-10 bg-muted rounded-full" />
                <div className="flex-1">
                  <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                </div>
              </div>
            </Card>
          ))
        ) : notifications.length === 0 ? (
          <div className="text-center py-12">
            <Bell className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-semibold text-lg mb-2">No notifications yet</h3>
            <p className="text-muted-foreground text-sm">
              We&apos;ll notify you when something happens
            </p>
          </div>
        ) : (
          notifications.map((notification) => {
            const Icon = iconMap[notification.type] || Bell;
            const colorClass = colorMap[notification.type] || 'bg-gray-100 text-gray-600';
            const isUnread = !notification.read_at;

            return (
              <Card
                key={notification.id}
                className={`p-4 cursor-pointer transition-colors hover:bg-muted/50 ${
                  isUnread ? 'border-l-4 border-l-primary' : ''
                }`}
                onClick={() => handleNotificationClick(notification)}
              >
                <div className="flex gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${colorClass}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium ${isUnread ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {notification.title}
                    </p>
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {notification.body}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatDistanceToNow(new Date(notification.created_at), { addSuffix: true })}
                    </p>
                  </div>
                  {isUnread && (
                    <div className="w-2 h-2 bg-primary rounded-full flex-shrink-0 mt-2" />
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
