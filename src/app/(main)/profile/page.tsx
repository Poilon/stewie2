'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Star,
  ChevronRight,
  CreditCard,
  Bell,
  Shield,
  HelpCircle,
  LogOut,
  Briefcase,
  HandHelping,
  Edit,
  ExternalLink,
} from 'lucide-react';
import { toast } from 'sonner';
import type { User } from '@/types';

export default function ProfilePage() {
  const router = useRouter();
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectLoading, setConnectLoading] = useState(false);

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) {
        router.push('/login');
        return;
      }

      const { data: userData } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .single();

      setUser(userData);
      setLoading(false);
    };

    fetchUser();
  }, [supabase, router]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const handleStripeConnect = async () => {
    setConnectLoading(true);

    const response = await fetch('/api/stripe/connect', {
      method: 'POST',
    });

    const data = await response.json();

    if (data.url) {
      window.location.href = data.url;
    } else {
      toast.error('Failed to setup payments');
    }

    setConnectLoading(false);
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const menuItems = [
    {
      icon: CreditCard,
      label: 'Payment Methods',
      href: '/profile/payment-methods',
    },
    {
      icon: Bell,
      label: 'Notifications',
      href: '/profile/notifications',
      badge: user.notifications_enabled ? 'On' : 'Off',
    },
    {
      icon: Shield,
      label: 'Privacy & Security',
      href: '/profile/privacy',
    },
    {
      icon: HelpCircle,
      label: 'Help & Support',
      href: '/profile/help',
    },
  ];

  return (
    <div className="pb-8">
      {/* Profile Header */}
      <div className="relative">
        <div className="h-24 bg-gradient-to-br from-primary/20 to-primary/5" />
        <div className="px-4 -mt-12">
          <div className="flex items-end gap-4 mb-4">
            <Avatar className="w-24 h-24 border-4 border-background">
              <AvatarImage src={user.avatar_url || undefined} />
              <AvatarFallback className="text-2xl bg-primary text-white">
                {user.full_name?.charAt(0) || 'U'}
              </AvatarFallback>
            </Avatar>
            <Button variant="outline" size="sm" className="mb-2">
              <Edit className="w-4 h-4 mr-1" />
              Edit
            </Button>
          </div>

          <h2 className="text-xl font-bold">{user.full_name || 'User'}</h2>
          <p className="text-muted-foreground text-sm mb-4">{user.email}</p>

          {/* Role Badge */}
          <Badge variant="secondary" className="mb-4">
            {user.role === 'both'
              ? 'Client & Stewie'
              : user.role === 'client'
              ? 'Client'
              : 'Stewie'}
          </Badge>
        </div>
      </div>

      {/* Stats */}
      <div className="px-4 mb-6">
        <Card className="p-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <Briefcase className="w-4 h-4 text-muted-foreground" />
                <span className="text-2xl font-bold">{user.total_missions_as_client}</span>
              </div>
              <p className="text-xs text-muted-foreground">Jobs Posted</p>
              {user.rating_as_client && (
                <div className="flex items-center justify-center gap-1 mt-1">
                  <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                  <span className="text-sm">{user.rating_as_client.toFixed(1)}</span>
                </div>
              )}
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 mb-1">
                <HandHelping className="w-4 h-4 text-muted-foreground" />
                <span className="text-2xl font-bold">{user.total_missions_as_stewie}</span>
              </div>
              <p className="text-xs text-muted-foreground">Jobs Done</p>
              {user.rating_as_stewie && (
                <div className="flex items-center justify-center gap-1 mt-1">
                  <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                  <span className="text-sm">{user.rating_as_stewie.toFixed(1)}</span>
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Stripe Connect */}
      {(user.role === 'stewie' || user.role === 'both') && (
        <div className="px-4 mb-6">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                  <CreditCard className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium">Receive Payments</p>
                  <p className="text-xs text-muted-foreground">
                    {user.stripe_account_enabled
                      ? 'Connected to Stripe'
                      : 'Setup to receive earnings'}
                  </p>
                </div>
              </div>
              {user.stripe_account_enabled ? (
                <Badge className="bg-green-100 text-green-700">Active</Badge>
              ) : (
                <Button
                  size="sm"
                  onClick={handleStripeConnect}
                  disabled={connectLoading}
                >
                  {connectLoading ? 'Loading...' : 'Setup'}
                  <ExternalLink className="w-3 h-3 ml-1" />
                </Button>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Menu Items */}
      <div className="px-4 space-y-2">
        {menuItems.map((item) => (
          <button
            key={item.label}
            onClick={() => router.push(item.href)}
            className="w-full flex items-center justify-between p-4 bg-card rounded-xl hover:bg-muted transition-colors"
          >
            <div className="flex items-center gap-3">
              <item.icon className="w-5 h-5 text-muted-foreground" />
              <span className="font-medium">{item.label}</span>
            </div>
            <div className="flex items-center gap-2">
              {item.badge && (
                <Badge variant="secondary" className="text-xs">
                  {item.badge}
                </Badge>
              )}
              <ChevronRight className="w-5 h-5 text-muted-foreground" />
            </div>
          </button>
        ))}
      </div>

      <Separator className="my-6" />

      {/* Sign Out */}
      <div className="px-4">
        <Button
          variant="ghost"
          className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={handleSignOut}
        >
          <LogOut className="w-5 h-5 mr-3" />
          Sign Out
        </Button>
      </div>
    </div>
  );
}
