import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-12-15.clover',
  typescript: true,
});

// Platform fee percentage (15%)
export const PLATFORM_FEE_PERCENTAGE = 0.15;

// Calculate platform fee and stewie payout
export function calculateFees(amount: number) {
  const platformFee = Math.round(amount * PLATFORM_FEE_PERCENTAGE);
  const stewiePayout = amount - platformFee;
  return { platformFee, stewiePayout };
}

// Create a PaymentIntent with manual capture for escrow-like functionality
export async function createPaymentIntent({
  amount,
  customerId,
  stewieAccountId,
  missionId,
}: {
  amount: number;
  customerId: string;
  stewieAccountId: string;
  missionId: string;
}) {
  const { platformFee } = calculateFees(amount);

  return stripe.paymentIntents.create({
    amount: amount * 100, // Convert to cents
    currency: 'eur',
    customer: customerId,
    capture_method: 'manual', // Don't capture immediately - escrow behavior
    transfer_data: {
      destination: stewieAccountId,
    },
    application_fee_amount: platformFee * 100, // Platform fee in cents
    metadata: {
      mission_id: missionId,
    },
  });
}

// Capture the payment after mission completion
export async function capturePayment(paymentIntentId: string) {
  return stripe.paymentIntents.capture(paymentIntentId);
}

// Cancel/refund the payment if mission is cancelled
export async function cancelPayment(paymentIntentId: string) {
  return stripe.paymentIntents.cancel(paymentIntentId);
}

// Create a Stripe Connect account link for onboarding Stewies
export async function createConnectAccountLink(
  accountId: string,
  refreshUrl: string,
  returnUrl: string
) {
  return stripe.accountLinks.create({
    account: accountId,
    refresh_url: refreshUrl,
    return_url: returnUrl,
    type: 'account_onboarding',
  });
}

// Create a Stripe Connect Express account for a Stewie
export async function createConnectAccount(email: string, userId: string) {
  return stripe.accounts.create({
    type: 'express',
    email,
    metadata: {
      user_id: userId,
    },
    capabilities: {
      transfers: { requested: true },
    },
  });
}

// Check if a Connect account is fully onboarded
export async function checkAccountStatus(accountId: string) {
  const account = await stripe.accounts.retrieve(accountId);
  return {
    chargesEnabled: account.charges_enabled,
    payoutsEnabled: account.payouts_enabled,
    detailsSubmitted: account.details_submitted,
  };
}

// Create a login link for Stewie to access their Stripe Dashboard
export async function createDashboardLink(accountId: string) {
  return stripe.accounts.createLoginLink(accountId);
}

// Create or retrieve a Stripe Customer for a client
export async function getOrCreateCustomer(email: string, userId: string) {
  // Search for existing customer
  const customers = await stripe.customers.list({
    email,
    limit: 1,
  });

  if (customers.data.length > 0) {
    return customers.data[0];
  }

  // Create new customer
  return stripe.customers.create({
    email,
    metadata: {
      user_id: userId,
    },
  });
}
