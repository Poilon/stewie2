import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createConnectAccount, createConnectAccountLink } from '@/lib/stripe/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();

    // Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get user data
    const { data: userData } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    let accountId = userData?.stripe_account_id;

    // Create Connect account if doesn't exist
    if (!accountId) {
      const account = await createConnectAccount(user.email!, user.id);
      accountId = account.id;

      // Save account ID
      await supabase
        .from('users')
        .update({ stripe_account_id: accountId })
        .eq('id', user.id);
    }

    // Create account link for onboarding
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const accountLink = await createConnectAccountLink(
      accountId,
      `${baseUrl}/profile/stripe-refresh`,
      `${baseUrl}/profile/stripe-return`
    );

    return NextResponse.json({ url: accountLink.url });
  } catch (error) {
    console.error('Stripe Connect error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
