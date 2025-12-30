import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { capturePayment } from '@/lib/stripe/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { missionId } = await request.json();

    // Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get mission
    const { data: mission, error: missionError } = await supabase
      .from('missions')
      .select('*')
      .eq('id', missionId)
      .single();

    if (missionError || !mission) {
      return NextResponse.json({ error: 'Mission not found' }, { status: 404 });
    }

    // Verify user is part of the mission
    if (mission.client_id !== user.id && mission.stewie_id !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    // Verify both parties have completed
    if (!mission.completed_by_client || !mission.completed_by_stewie) {
      return NextResponse.json(
        { error: 'Both parties must confirm completion' },
        { status: 400 }
      );
    }

    // Verify payment hasn't been captured yet
    if (mission.payment_captured) {
      return NextResponse.json({ error: 'Payment already captured' }, { status: 400 });
    }

    // Capture the payment
    if (!mission.stripe_payment_intent_id) {
      return NextResponse.json({ error: 'No payment intent found' }, { status: 400 });
    }

    const paymentIntent = await capturePayment(mission.stripe_payment_intent_id);

    // Update mission
    await supabase
      .from('missions')
      .update({
        payment_captured: true,
        status: 'completed',
      })
      .eq('id', missionId);

    // Update user stats
    await supabase.rpc('increment_user_missions', {
      client_user_id: mission.client_id,
      stewie_user_id: mission.stewie_id,
    });

    // Create notifications
    await supabase.from('notifications').insert([
      {
        user_id: mission.stewie_id,
        type: 'payment_received',
        title: 'Payment Received!',
        body: `You've earned €${(mission.stewie_payout / 100).toFixed(2)} for completing the mission.`,
        data: { mission_id: missionId },
      },
      {
        user_id: mission.client_id,
        type: 'mission_completed',
        title: 'Mission Completed',
        body: 'The mission has been completed. Don\'t forget to leave a review!',
        data: { mission_id: missionId },
      },
    ]);

    return NextResponse.json({
      success: true,
      paymentIntentId: paymentIntent.id,
    });
  } catch (error) {
    console.error('Capture payment error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
