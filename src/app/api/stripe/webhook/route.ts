import { NextRequest, NextResponse } from 'next/server';
import { stripe } from '@/lib/stripe/server';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

// Use service role for webhook handling
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'No signature' }, { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  try {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const missionId = paymentIntent.metadata.mission_id;

        if (missionId) {
          await supabase
            .from('missions')
            .update({ status: 'in_progress' })
            .eq('id', missionId);

          // Get mission details for notification
          const { data: mission } = await supabase
            .from('missions')
            .select('*, request:requests(title)')
            .eq('id', missionId)
            .single();

          if (mission) {
            // Notify stewie that mission has started
            await supabase.from('notifications').insert({
              user_id: mission.stewie_id,
              type: 'mission_started',
              title: 'New Mission!',
              body: `You've been hired for "${mission.request?.title}". Get started!`,
              data: { mission_id: missionId },
            });
          }
        }
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const missionId = paymentIntent.metadata.mission_id;

        if (missionId) {
          // Update mission status
          await supabase
            .from('missions')
            .update({ status: 'cancelled' })
            .eq('id', missionId);

          // Get mission to restore request status
          const { data: mission } = await supabase
            .from('missions')
            .select('request_id, proposal_id')
            .eq('id', missionId)
            .single();

          if (mission) {
            // Restore request status
            await supabase
              .from('requests')
              .update({ status: 'open' })
              .eq('id', mission.request_id);

            // Restore proposal status
            await supabase
              .from('proposals')
              .update({ status: 'pending' })
              .eq('id', mission.proposal_id);
          }
        }
        break;
      }

      case 'account.updated': {
        const account = event.data.object as Stripe.Account;
        const userId = account.metadata?.user_id;

        if (userId && account.charges_enabled && account.payouts_enabled) {
          await supabase
            .from('users')
            .update({ stripe_account_enabled: true })
            .eq('id', userId);
        }
        break;
      }

      case 'transfer.created': {
        // Log transfer for analytics
        const transfer = event.data.object as Stripe.Transfer;
        console.log('Transfer created:', transfer.id, transfer.amount / 100, 'EUR');
        break;
      }

      default:
        console.log('Unhandled event type:', event.type);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 });
  }
}
