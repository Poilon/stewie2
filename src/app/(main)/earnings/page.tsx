'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  TrendingUp,
  ArrowUpRight,
  Calendar,
  ExternalLink,
  Briefcase,
  Euro,
} from 'lucide-react';
import { format } from 'date-fns';
import type { Mission, User } from '@/types';

export default function EarningsPage() {
  const supabase = createClient();
  const [user, setUser] = useState<User | null>(null);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalEarnings, setTotalEarnings] = useState(0);
  const [thisMonthEarnings, setThisMonthEarnings] = useState(0);
  const [pendingEarnings, setPendingEarnings] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const { data: userData } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .single();

      setUser(userData);

      // Fetch completed missions as stewie
      const { data: missionsData } = await supabase
        .from('missions')
        .select(`
          *,
          request:requests(title)
        `)
        .eq('stewie_id', authUser.id)
        .order('created_at', { ascending: false });

      if (missionsData) {
        setMissions(missionsData);

        // Calculate earnings
        const total = missionsData
          .filter((m) => m.status === 'completed' && m.payment_captured)
          .reduce((sum, m) => sum + m.stewie_payout, 0);

        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const thisMonth = missionsData
          .filter(
            (m) =>
              m.status === 'completed' &&
              m.payment_captured &&
              new Date(m.created_at) >= startOfMonth
          )
          .reduce((sum, m) => sum + m.stewie_payout, 0);

        const pending = missionsData
          .filter((m) => m.status === 'in_progress' || (m.status === 'completed' && !m.payment_captured))
          .reduce((sum, m) => sum + m.stewie_payout, 0);

        setTotalEarnings(total);
        setThisMonthEarnings(thisMonth);
        setPendingEarnings(pending);
      }

      setLoading(false);
    };

    fetchData();
  }, [supabase]);

  const handleOpenStripeDashboard = async () => {
    if (!user?.stripe_account_id) {
      return;
    }

    // In production, create a login link via API
    window.open('https://dashboard.stripe.com', '_blank');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="p-4 space-y-6">
      {/* Balance Card */}
      <Card className="p-6 bg-gradient-to-br from-primary to-primary/80 text-white">
        <p className="text-sm opacity-80 mb-1">Total Earnings</p>
        <div className="flex items-baseline gap-2 mb-4">
          <span className="text-4xl font-bold">€{(totalEarnings / 100).toFixed(2)}</span>
          <span className="text-sm opacity-80">EUR</span>
        </div>

        <div className="flex gap-4 mb-4">
          <div>
            <p className="text-xs opacity-80">This Month</p>
            <p className="font-semibold">€{(thisMonthEarnings / 100).toFixed(2)}</p>
          </div>
          <div>
            <p className="text-xs opacity-80">Pending</p>
            <p className="font-semibold">€{(pendingEarnings / 100).toFixed(2)}</p>
          </div>
        </div>

        {user?.stripe_account_enabled && (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleOpenStripeDashboard}
            className="bg-white/20 hover:bg-white/30 text-white border-0"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            View Stripe Dashboard
          </Button>
        )}
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-green-600" />
            </div>
            <span className="text-sm text-muted-foreground">Completed</span>
          </div>
          <p className="text-2xl font-bold">
            {missions.filter((m) => m.status === 'completed').length}
          </p>
          <p className="text-xs text-muted-foreground">missions</p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
              <Briefcase className="w-4 h-4 text-blue-600" />
            </div>
            <span className="text-sm text-muted-foreground">In Progress</span>
          </div>
          <p className="text-2xl font-bold">
            {missions.filter((m) => m.status === 'in_progress').length}
          </p>
          <p className="text-xs text-muted-foreground">missions</p>
        </Card>
      </div>

      {/* Transaction History */}
      <div>
        <h3 className="font-semibold mb-4">Transaction History</h3>

        {missions.length === 0 ? (
          <Card className="p-8 text-center">
            <Euro className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <h4 className="font-semibold mb-2">No earnings yet</h4>
            <p className="text-sm text-muted-foreground">
              Complete missions to start earning
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {missions.map((mission) => (
              <TransactionItem key={mission.id} mission={mission} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TransactionItem({ mission }: { mission: Mission & { request?: { title: string } } }) {
  const statusConfig = {
    pending: { color: 'bg-yellow-100 text-yellow-700', label: 'Pending' },
    in_progress: { color: 'bg-blue-100 text-blue-700', label: 'In Progress' },
    completed: { color: 'bg-green-100 text-green-700', label: 'Paid' },
    cancelled: { color: 'bg-red-100 text-red-700', label: 'Cancelled' },
    disputed: { color: 'bg-orange-100 text-orange-700', label: 'Disputed' },
  };

  const status = statusConfig[mission.status];

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className="font-medium line-clamp-1">{mission.request?.title || 'Mission'}</p>
          <div className="flex items-center gap-2 mt-1">
            <Calendar className="w-3 h-3 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">
              {format(new Date(mission.created_at), 'MMM d, yyyy')}
            </span>
            <Badge className={`text-xs ${status.color}`}>{status.label}</Badge>
          </div>
        </div>
        <div className="text-right">
          <p className={`font-bold ${mission.status === 'completed' ? 'text-success' : 'text-muted-foreground'}`}>
            +€{(mission.stewie_payout / 100).toFixed(2)}
          </p>
        </div>
      </div>
    </Card>
  );
}
