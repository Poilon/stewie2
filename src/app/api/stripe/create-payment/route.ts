import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  stripe,
  createPaymentIntent,
  getOrCreateCustomer,
  calculateFees,
} from '@/lib/stripe/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { proposalId } = await request.json();

    // Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get proposal with request and stewie info
    const { data: proposal, error: proposalError } = await supabase
      .from('proposals')
      .select(`
        *,
        request:requests(*),
        stewie:users(*)
      `)
      .eq('id', proposalId)
      .single();

    if (proposalError || !proposal) {
      return NextResponse.json({ error: 'Proposal not found' }, { status: 404 });
    }

    // Verify user is the request owner
    if (proposal.request.user_id !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Verify proposal is pending
    if (proposal.status !== 'pending') {
      return NextResponse.json({ error: 'Proposal is no longer available' }, { status: 400 });
    }

    // Verify stewie has Stripe account
    if (!proposal.stewie.stripe_account_id || !proposal.stewie.stripe_account_enabled) {
      return NextResponse.json(
        { error: 'Stewie has not completed payment setup' },
        { status: 400 }
      );
    }

    // Get or create Stripe customer for the client
    const { data: clientUser } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single();

    let customerId = clientUser?.stripe_customer_id;

    if (!customerId) {
      const customer = await getOrCreateCustomer(user.email!, user.id);
      customerId = customer.id;

      // Save customer ID
      await supabase
        .from('users')
        .update({ stripe_customer_id: customerId })
        .eq('id', user.id);
    }

    // Calculate fees
    const { platformFee, stewiePayout } = calculateFees(proposal.amount);

    // Create mission
    const { data: mission, error: missionError } = await supabase
      .from('missions')
      .insert({
        request_id: proposal.request_id,
        proposal_id: proposalId,
        client_id: user.id,
        stewie_id: proposal.stewie_id,
        amount: proposal.amount,
        platform_fee: platformFee,
        stewie_payout: stewiePayout,
        status: 'pending',
      })
      .select()
      .single();

    if (missionError || !mission) {
      return NextResponse.json({ error: 'Failed to create mission' }, { status: 500 });
    }

    // Create PaymentIntent with manual capture
    const paymentIntent = await createPaymentIntent({
      amount: proposal.amount,
      customerId,
      stewieAccountId: proposal.stewie.stripe_account_id,
      missionId: mission.id,
    });

    // Update mission with payment intent ID
    await supabase
      .from('missions')
      .update({ stripe_payment_intent_id: paymentIntent.id })
      .eq('id', mission.id);

    // Update proposal status
    await supabase
      .from('proposals')
      .update({ status: 'accepted' })
      .eq('id', proposalId);

    // Reject other proposals
    await supabase
      .from('proposals')
      .update({ status: 'rejected' })
      .eq('request_id', proposal.request_id)
      .neq('id', proposalId);

    // Update request status
    await supabase
      .from('requests')
      .update({ status: 'in_progress' })
      .eq('id', proposal.request_id);

    return NextResponse.json({
      clientSecret: paymentIntent.client_secret,
      missionId: mission.id,
    });
  } catch (error) {
    console.error('Create payment error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
