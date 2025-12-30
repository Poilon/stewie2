'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Bell, BellOff } from 'lucide-react';
import { toast } from 'sonner';

export default function NotificationsPage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);

  const requestNotifications = async () => {
    setLoading(true);

    if (!('Notification' in window)) {
      toast.error('Notifications are not supported by your browser');
      router.push('/onboarding/profile');
      return;
    }

    const permission = await Notification.requestPermission();

    if (permission === 'granted') {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();

      if (user) {
        // Update notifications preference
        await supabase
          .from('users')
          .update({ notifications_enabled: true })
          .eq('id', user.id);
      }

      toast.success('Notifications enabled!');
    }

    router.push('/onboarding/profile');
  };

  const skipNotifications = () => {
    router.push('/onboarding/profile');
  };

  return (
    <div className="min-h-screen flex flex-col bg-background safe-top safe-bottom">
      {/* Progress indicator */}
      <div className="px-6 pt-6">
        <div className="flex gap-2">
          <div className="flex-1 h-1 bg-primary rounded-full" />
          <div className="flex-1 h-1 bg-primary rounded-full" />
          <div className="flex-1 h-1 bg-muted rounded-full" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        {/* Notification Illustration */}
        <div className="w-48 h-48 mb-8 relative">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 rounded-3xl transform -rotate-6" />
          <div className="absolute inset-0 bg-card rounded-3xl shadow-lg flex items-center justify-center">
            <div className="relative">
              <div className="w-20 h-20 bg-primary/10 rounded-full flex items-center justify-center">
                <Bell className="w-10 h-10 text-primary" />
              </div>
              {/* Notification badges */}
              <div className="absolute -top-1 -right-1 w-6 h-6 bg-destructive rounded-full flex items-center justify-center text-white text-xs font-bold">
                3
              </div>
              <div className="absolute -bottom-2 -left-2 w-8 h-8 bg-success rounded-full flex items-center justify-center">
                <span className="text-white text-lg">$</span>
              </div>
            </div>
          </div>
        </div>

        <h1 className="text-2xl font-bold text-foreground text-center mb-3">
          Stay in the
          <br />
          <span className="text-primary">Loop</span>
        </h1>

        <p className="text-muted-foreground text-center text-sm leading-relaxed max-w-xs mb-4">
          Get notified when someone accepts your request, sends you a message, or when new jobs pop up nearby.
        </p>

        {/* Benefits list */}
        <div className="space-y-2 mb-8">
          {[
            'New job opportunities near you',
            'Messages from clients & Stewies',
            'Payment confirmations',
          ].map((benefit, index) => (
            <div key={index} className="flex items-center gap-2 text-sm text-muted-foreground">
              <div className="w-1.5 h-1.5 bg-primary rounded-full" />
              {benefit}
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="px-6 pb-8 space-y-3">
        <Button
          onClick={requestNotifications}
          className="w-full h-14 text-base font-medium rounded-2xl gap-2"
          disabled={loading}
        >
          <Bell className="w-5 h-5" />
          {loading ? 'Enabling...' : 'Enable Notifications'}
        </Button>

        <Button
          onClick={skipNotifications}
          variant="ghost"
          className="w-full h-12 text-sm text-muted-foreground"
        >
          <BellOff className="w-4 h-4 mr-2" />
          Not right now
        </Button>
      </div>
    </div>
  );
}
